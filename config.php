<?php
// Configuración de la base de datos
define('DB_HOST', 'localhost');
define('DB_NAME', 'c2760180_coros');
define('DB_USER', 'c2760180');
define('DB_PASS', 'MarceloIms011');
define('DB_CHARSET', 'utf8mb4');

// Configuración de la aplicación
date_default_timezone_set('America/Argentina/Buenos_Aires');

// Función para obtener conexión a la base de datos
function getDBConnection() {
    try {
        $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        
        $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        return $pdo;
    } catch (PDOException $e) {
        error_log("Error de conexión a la base de datos: " . $e->getMessage());
        return null;
    }
}

// Función para enviar respuesta JSON
function sendJSONResponse($data) {
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

// Función para validar datos de entrada
function validateInput($data) {
    if (is_array($data)) {
        return array_map('validateInput', $data);
    }
    return htmlspecialchars(strip_tags(trim($data)), ENT_QUOTES, 'UTF-8');
}
?>
