<?php
require_once 'config.php';

// Permitir CORS
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Obtener datos JSON del request
$input = file_get_contents('php://input');
$data = json_decode($input, true);

if (!$data || !isset($data['action'])) {
    sendJSONResponse(['success' => false, 'message' => 'Acción no especificada']);
}

$action = $data['action'];

// Enrutador de acciones
switch ($action) {
    case 'login':
        handleLogin($data);
        break;
    case 'getCoreutas':
        getCoreutas($data);
        break;
    case 'getObras':
        getObras($data);
        break;
    default:
        sendJSONResponse(['success' => false, 'message' => 'Acción no válida']);
}

// Función para manejar el login
function handleLogin($data) {
    if (!isset($data['dni']) || !isset($data['password'])) {
        sendJSONResponse(['success' => false, 'message' => 'DNI y contraseña son requeridos']);
    }
    
    $dni = validateInput($data['dni']);
    $password = validateInput($data['password']);
    
    $db = getDBConnection();
    if (!$db) {
        sendJSONResponse(['success' => false, 'message' => 'Error de conexión a la base de datos']);
    }
    
    // Verificar en tabla usuario (coreutas)
    $stmt = $db->prepare("SELECT dni, nombre, u, p, email, cumple_mes, cumple_dia FROM usuario WHERE dni = :dni");
    $stmt->execute(['dni' => $dni]);
    $user = $stmt->fetch();
    
    if ($user && $user['p'] === $password) {
        // Usuario válido, obtener sus coros
        $stmt = $db->prepare("
            SELECT cu.coro_id, c.coro, cu.voz 
            FROM coro_usuario cu
            INNER JOIN coros c ON cu.coro_id = c.coro_id
            WHERE cu.dni = :dni
        ");
        $stmt->execute(['dni' => $dni]);
        $coros = $stmt->fetchAll();
        
        sendJSONResponse([
            'success' => true,
            'user' => [
                'dni' => $user['dni'],
                'nombre' => $user['nombre'],
                'email' => $user['email']
            ],
            'coros' => $coros
        ]);
    } else {
        sendJSONResponse(['success' => false, 'message' => 'Credenciales incorrectas']);
    }
}

// Función para obtener coreutas de un coro
function getCoreutas($data) {
    if (!isset($data['coro_id'])) {
        sendJSONResponse(['success' => false, 'message' => 'ID de coro requerido']);
    }
    
    $coro_id = validateInput($data['coro_id']);
    
    $db = getDBConnection();
    if (!$db) {
        sendJSONResponse(['success' => false, 'message' => 'Error de conexión a la base de datos']);
    }
    
    // Obtener coreutas del coro
    $stmt = $db->prepare("
        SELECT u.dni, u.nombre, u.email, u.cumple_mes, u.cumple_dia, cu.voz
        FROM usuario u
        INNER JOIN coro_usuario cu ON u.dni = cu.dni
        WHERE cu.coro_id = :coro_id
        ORDER BY u.nombre ASC
    ");
    $stmt->execute(['coro_id' => $coro_id]);
    $coreutas = $stmt->fetchAll();
    
    sendJSONResponse([
        'success' => true,
        'coreutas' => $coreutas
    ]);
}

// Función para obtener obras de un coro filtradas por voz
function getObras($data) {
    if (!isset($data['coro_id']) || !isset($data['voz'])) {
        sendJSONResponse(['success' => false, 'message' => 'ID de coro y voz requeridos']);
    }
    
    $coro_id = validateInput($data['coro_id']);
    $voz = validateInput($data['voz']);
    
    // Log para debugging
    error_log("getObras: coro_id=$coro_id, voz=$voz");
    
    $db = getDBConnection();
    if (!$db) {
        sendJSONResponse(['success' => false, 'message' => 'Error de conexión a la base de datos']);
    }
    
    // Obtener obras del coro
    $stmt = $db->prepare("
        SELECT obra_id, coro_id, nombre, autor, arreglo
        FROM obras
        WHERE coro_id = :coro_id
        ORDER BY nombre ASC
    ");
    $stmt->execute(['coro_id' => $coro_id]);
    $obras = $stmt->fetchAll();
    
    error_log("Total obras encontradas: " . count($obras));
    
    // Para cada obra, obtener sus archivos
    foreach ($obras as &$obra) {
        $stmt = $db->prepare("
            SELECT id, nombre, tipo, ruta, tamano, fecha_subida
            FROM archivos
            WHERE obra_id_fk = :obra_id
            ORDER BY nombre ASC
        ");
        $stmt->execute(['obra_id' => $obra['obra_id']]);
        $archivos = $stmt->fetchAll();
        
        error_log("Obra '{$obra['nombre']}': " . count($archivos) . " archivos totales");
        
        // Filtrar archivos por voz del usuario
        // Tipos en la BD: "Partitura", "Bajo", "Baritono", "Tenor", "Contralto", "Soprano", "General"
        // Lógica:
        // - "Partitura" y "General" → se muestran a TODOS
        // - Tipos con nombre de voz → solo se muestran a esa voz específica
        
        $archivosFiltrados = [];
        $vozLower = strtolower($voz);
        
        error_log("Voz del usuario: $voz");
        
        foreach ($archivos as $archivo) {
            $tipoArchivo = strtolower($archivo['tipo']);
            
            error_log("  Analizando: {$archivo['nombre']} (tipo: {$archivo['tipo']})");
            
            // Incluir si es Partitura o General (para todos)
            if ($tipoArchivo === 'partitura' || $tipoArchivo === 'general') {
                $archivosFiltrados[] = $archivo;
                error_log("    ✓ INCLUIDO (tipo: $tipoArchivo - para todos)");
                continue;
            }
            
            // Incluir si el tipo coincide con la voz del usuario
            if ($tipoArchivo === $vozLower) {
                $archivosFiltrados[] = $archivo;
                error_log("    ✓ INCLUIDO (tipo: $tipoArchivo - coincide con voz)");
                continue;
            }
            
            error_log("    ✗ EXCLUIDO (tipo: $tipoArchivo - no coincide con voz)");
        }
        
        error_log("  Archivos filtrados: " . count($archivosFiltrados));
        $obra['archivos'] = $archivosFiltrados;
    }
    
    sendJSONResponse([
        'success' => true,
        'obras' => $obras
    ]);
}

// Función auxiliar para obtener las voces permitidas según la voz del usuario
function obtenerVocesPermitidas($voz) {
    $vozLower = strtolower($voz);
    
    // Mapeo de voces similares
    $mapaVoces = [
        'bajo' => ['bajo'],
        'baritono' => ['baritono', 'barítono'],
        'tenor' => ['tenor'],
        'contralto' => ['contralto', 'alto'],
        'soprano' => ['soprano']
    ];
    
    foreach ($mapaVoces as $vozPrincipal => $variantes) {
        if (in_array($vozLower, $variantes)) {
            return array_merge([$voz], $variantes);
        }
    }
    
    return [$voz];
}
?>
