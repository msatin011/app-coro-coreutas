// Estado de la aplicación
const appState = {
    user: null,
    selectedCoro: null,
    coreutas: [],
    obras: [],
    currentTab: 'coreutas'
};

// Inicialización de la aplicación
document.addEventListener('DOMContentLoaded', () => {
    // Registrar Service Worker
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('service-worker.js')
            .then(reg => console.log('Service Worker registrado', reg))
            .catch(err => console.log('Error al registrar Service Worker', err));
    }

    // Mostrar splash screen durante 2 segundos
    setTimeout(() => {
        document.getElementById('splash').classList.remove('active');
        document.getElementById('loginScreen').classList.add('active');
    }, 2000);

    // Event Listeners
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('btnSelectCoro').addEventListener('click', handleCoroSelection);
    document.getElementById('btnLogout').addEventListener('click', handleLogout);
    document.getElementById('searchCoreutas').addEventListener('input', filterCoreutas);

    // Navigation tabs
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });
    
    // Event delegation para botones de archivos (configurar UNA SOLA VEZ)
    setupFileButtonsEventDelegation();
});

// Configurar event delegation para botones de archivos
function setupFileButtonsEventDelegation() {
    console.log('🔧 Configurando event delegation para botones de archivos...');
    
    const obrasListContainer = document.getElementById('obrasList');
    
    if (!obrasListContainer) {
        console.error('❌ No se encontró el contenedor obrasList');
        return;
    }
    
    // Event delegation: escuchar clicks en el contenedor padre
    obrasListContainer.addEventListener('click', function(e) {
        console.log('👆 Click detectado en obrasList');
        
        // Buscar si el click fue en un botón .btn-view o dentro de él
        const button = e.target.closest('.btn-view');
        
        if (!button) {
            console.log('   No es un botón .btn-view');
            return;
        }
        
        e.preventDefault();
        e.stopPropagation();
        
        const tipo = button.getAttribute('data-tipo');
        const ruta = button.getAttribute('data-ruta');
        const nombre = button.getAttribute('data-nombre');
        
        console.log('✅ Botón clickeado:', { tipo, ruta, nombre });
        
        if (tipo === 'pdf') {
            console.log('📄 Abriendo PDF...');
            window.openPDF(ruta, nombre);
        } else if (tipo === 'audio') {
            console.log('🎵 Abriendo Audio...');
            window.openAudio(ruta, nombre);
        } else {
            console.log('⚠️ Tipo de archivo desconocido:', tipo);
        }
    });
    
    console.log('✅ Event delegation configurado correctamente');
}

// Manejo del Login
async function handleLogin(e) {
    e.preventDefault();
    
    const dni = document.getElementById('dni').value;
    const password = document.getElementById('password').value;
    
    showLoading(true);
    
    try {
        const response = await fetch('api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'login',
                dni: dni,
                password: password
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            appState.user = data.user;
            
            if (data.coros.length > 1) {
                // Usuario pertenece a múltiples coros
                showCoroSelection(data.coros);
            } else if (data.coros.length === 1) {
                // Usuario pertenece a un solo coro
                appState.selectedCoro = data.coros[0];
                showMainApp();
            } else {
                showError('No perteneces a ningún coro');
            }
        } else {
            showError(data.message || 'Credenciales incorrectas');
        }
    } catch (error) {
        console.error('Error en login:', error);
        showError('Error al conectar con el servidor');
    } finally {
        showLoading(false);
    }
}

// Mostrar selección de coro
function showCoroSelection(coros) {
    const select = document.getElementById('coroSelect');
    select.innerHTML = '<option value="">Selecciona un coro...</option>';
    
    coros.forEach(coro => {
        const option = document.createElement('option');
        option.value = coro.coro_id;
        option.textContent = `${coro.coro} - ${coro.voz}`;
        option.dataset.voz = coro.voz;
        option.dataset.coroNombre = coro.coro;
        select.appendChild(option);
    });
    
    // Ocultar todas las pantallas primero
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    
    // Mostrar solo la pantalla de selección de coro
    document.getElementById('coroSelectionScreen').classList.add('active');
}

// Manejo de selección de coro
function handleCoroSelection() {
    const select = document.getElementById('coroSelect');
    const selectedOption = select.options[select.selectedIndex];
    
    if (!select.value) {
        alert('Por favor selecciona un coro');
        return;
    }
    
    appState.selectedCoro = {
        coro_id: select.value,
        coro: selectedOption.dataset.coroNombre || selectedOption.textContent.split(' - ')[0],
        voz: selectedOption.dataset.voz
    };
    
    showMainApp();
}

// Mostrar aplicación principal
async function showMainApp() {
    // Ocultar todas las pantallas primero
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    
    // Mostrar solo la pantalla principal
    document.getElementById('mainScreen').classList.add('active');
    
    // Actualizar header
    document.getElementById('coroName').textContent = appState.selectedCoro.coro;
    document.getElementById('userName').textContent = appState.user.nombre;
    document.getElementById('vozFilter').textContent = `Voz: ${appState.selectedCoro.voz}`;
    
    // Cargar datos
    await loadCoreutas();
    await loadObras();
}

// Cargar coreutas
async function loadCoreutas() {
    showLoading(true);
    
    try {
        const response = await fetch('api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'getCoreutas',
                coro_id: appState.selectedCoro.coro_id
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            appState.coreutas = data.coreutas;
            renderCoreutas(appState.coreutas);
        }
    } catch (error) {
        console.error('Error al cargar coreutas:', error);
    } finally {
        showLoading(false);
    }
}

// Renderizar coreutas
function renderCoreutas(coreutas) {
    const container = document.getElementById('coreutasList');
    
    if (coreutas.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="none">
                    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8z" stroke="currentColor" stroke-width="2"/>
                </svg>
                <h3>No hay coreutas</h3>
                <p>No se encontraron coreutas en este coro</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = coreutas.map(coreuta => `
        <div class="coreuta-card">
            <div class="coreuta-name">${coreuta.nombre}</div>
            <div class="coreuta-info">
                <div class="info-row">
                    <span class="info-label">DNI:</span>
                    <span>${coreuta.dni}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Voz:</span>
                    <span class="voz-badge">${coreuta.voz}</span>
                </div>
                ${coreuta.email ? `
                    <div class="info-row">
                        <span class="info-label">Email:</span>
                        <span>${coreuta.email}</span>
                    </div>
                ` : ''}
            </div>
        </div>
    `).join('');
}

// Filtrar coreutas
function filterCoreutas(e) {
    const searchTerm = e.target.value.toLowerCase();
    const filtered = appState.coreutas.filter(coreuta => 
        coreuta.nombre.toLowerCase().includes(searchTerm) ||
        coreuta.dni.toString().includes(searchTerm) ||
        coreuta.voz.toLowerCase().includes(searchTerm)
    );
    renderCoreutas(filtered);
}

// Cargar obras
async function loadObras() {
    showLoading(true);
    
    console.log('🔄 Cargando obras para:', {
        coro_id: appState.selectedCoro.coro_id,
        voz: appState.selectedCoro.voz
    });
    
    try {
        const response = await fetch('api.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'getObras',
                coro_id: appState.selectedCoro.coro_id,
                voz: appState.selectedCoro.voz
            })
        });
        
        const data = await response.json();
        console.log('📥 Respuesta de API:', data);
        
        if (data.success) {
            appState.obras = data.obras;
            console.log('✅ Obras cargadas:', data.obras.length);
            renderObras(appState.obras);
        } else {
            console.error('❌ Error en respuesta:', data.message);
        }
    } catch (error) {
        console.error('❌ Error al cargar obras:', error);
    } finally {
        showLoading(false);
    }
}

// Renderizar obras
function renderObras(obras) {
    console.log('🎵 Renderizando obras. Total:', obras.length);
    
    const container = document.getElementById('obrasList');
    
    if (obras.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="none">
                    <path d="M9 18V5l12-2v13M9 18c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3zM21 16c0 1.657-1.343 3-3 3s-3-1.343-3-3 1.343-3 3-3 3 1.343 3 3z" stroke="currentColor" stroke-width="2"/>
                </svg>
                <h3>No hay obras</h3>
                <p>No se encontraron obras para tu voz</p>
            </div>
        `;
        return;
    }
    
    // Log de cada obra y sus archivos
    obras.forEach((obra, index) => {
        console.log(`  Obra ${index + 1}: ${obra.nombre}`);
        console.log(`    Archivos:`, obra.archivos ? obra.archivos.length : 0);
        if (obra.archivos && obra.archivos.length > 0) {
            obra.archivos.forEach((archivo, i) => {
                console.log(`      ${i + 1}. ${archivo.nombre} (${archivo.tipo})`);
            });
        }
    });
    
    container.innerHTML = obras.map(obra => `
        <div class="obra-card">
            <div class="obra-header">
                <div class="obra-title">${obra.nombre}</div>
                <div class="obra-author">${obra.autor}</div>
            </div>
            <div class="obra-body">
                <div class="obra-info">
                    ${obra.arreglo ? `
                        <div class="obra-info-row">
                            <span class="obra-info-label">Arreglo:</span>
                            <span class="obra-info-value">${obra.arreglo}</span>
                        </div>
                    ` : ''}
                </div>
                ${obra.archivos && obra.archivos.length > 0 ? `
                    <div class="archivos-section">
                        <div class="archivos-title">Archivos Disponibles</div>
                        ${obra.archivos.map(archivo => renderArchivo(archivo)).join('')}
                    </div>
                ` : '<p style="color: #999; font-size: 14px;">No hay archivos disponibles</p>'}
            </div>
        </div>
    `).join('');
    
    console.log('✅ Obras renderizadas, HTML insertado en el DOM');
}

// Renderizar archivo
function renderArchivo(archivo) {
    console.log('📁 Renderizando archivo:', archivo);
    
    // Interpretar el tipo según los valores de la base de datos
    // "Partitura" = PDF
    // "Bajo", "Baritono", "Tenor", "Contralto", "Soprano", "General" = Audio (MP3)
    const tipoLower = archivo.tipo.toLowerCase();
    const isPDF = tipoLower === 'partitura';
    const isAudio = ['bajo', 'baritono', 'tenor', 'contralto', 'soprano', 'general'].includes(tipoLower);
    
    console.log('   Tipo original:', archivo.tipo, '| PDF:', isPDF, '| Audio:', isAudio);
    
    // Determinar la extensión real del archivo basado en el tipo
    let tipoArchivo = 'pdf'; // por defecto
    if (isPDF) {
        tipoArchivo = 'pdf';
    } else if (isAudio) {
        tipoArchivo = 'audio';
    }
    
    const html = `
        <div class="archivo-item">
            ${isPDF || isAudio ? `
                <button class="btn-view" 
                        data-tipo="${tipoArchivo}" 
                        data-ruta="${archivo.ruta}" 
                        data-nombre="${archivo.nombre}">
                    ${isPDF ? '📄 Ver' : '🎵 Reproducir'}
                </button>
            ` : ''}
            <div class="archivo-info">
                <div class="archivo-details">
                    <div class="archivo-name">${archivo.nombre}</div>
                    <div class="archivo-meta">${formatFileSize(archivo.tamano)}</div>
                </div>
            </div>
        </div>
    `;
    
    console.log('   Botón generado:', (isPDF || isAudio) ? '✅ SÍ' : '❌ NO');
    
    return html;
}

// Abrir PDF en modal - exponer globalmente
window.openPDF = function(ruta, nombre) {
    const rutaModificada = '../director/' + ruta;
    console.log('Ruta modificada:', rutaModificada);
    document.getElementById('pdfTitle').textContent = nombre;
    const pdfViewer = document.getElementById('pdfViewer');
    pdfViewer.src = '';
    
    // Pequeño delay para asegurar que se limpió
    setTimeout(() => {
        // Configurar el iframe con parámetros para forzar visualización
        pdfViewer.src = rutaModificada + '#toolbar=1&navpanes=0&scrollbar=1&view=FitH';
        
        // Mostrar el modal
        const modal = document.getElementById('pdfModal');
        modal.classList.add('active');
        document.body.style.overflow = 'hidden'; // Prevenir scroll del body
        console.log('Modal PDF abierto');
    }, 100);
}

// Cerrar modal PDF - exponer globalmente
window.closePdfModal = function() {
    console.log('Cerrando PDF modal');
    const modal = document.getElementById('pdfModal');
    modal.classList.remove('active');
    document.body.style.overflow = ''; // Restaurar scroll
    
    // Limpiar el iframe
    setTimeout(() => {
        document.getElementById('pdfViewer').src = '';
    }, 300);
}

// Abrir audio en modal - exponer globalmente
window.openAudio = function(ruta, nombre) {
    console.log('Abriendo Audio:', { ruta, nombre });
    
    // Modificar la ruta según las instrucciones
    const rutaModificada = '../director/' + ruta;
    console.log('Ruta modificada:', rutaModificada);
    
    // Detectar el tipo de audio desde la extensión del archivo
    const extension = ruta.split('.').pop().toLowerCase();
    console.log('Extensión detectada:', extension);
    
    document.getElementById('audioTitle').textContent = nombre;
    const audioPlayer = document.getElementById('audioPlayer');
    
    // Configurar el tipo MIME según la extensión
    let mimeType = 'audio/mpeg'; // por defecto mp3
    if (extension === 'wav') mimeType = 'audio/wav';
    else if (extension === 'ogg') mimeType = 'audio/ogg';
    else if (extension === 'm4a') mimeType = 'audio/mp4';
    
    audioPlayer.src = rutaModificada;
    audioPlayer.type = mimeType;
    document.getElementById('audioModal').classList.add('active');
    
    // Intentar reproducir
    audioPlayer.play().catch(error => {
        console.error('Error al reproducir audio:', error);
        alert('No se pudo reproducir el audio. Verifica que el archivo exista en: ' + rutaModificada);
    });
}

// Cerrar modal audio - exponer globalmente
window.closeAudioModal = function() {
    console.log('Cerrando Audio modal');
    const audioPlayer = document.getElementById('audioPlayer');
    audioPlayer.pause();
    audioPlayer.src = '';
    document.getElementById('audioModal').classList.remove('active');
}

// Cambiar de pestaña
function switchTab(tabName) {
    appState.currentTab = tabName;
    
    // Actualizar botones
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.tab === tabName);
    });
    
    // Actualizar contenido
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    if (tabName === 'coreutas') {
        document.getElementById('coreutasTab').classList.add('active');
    } else if (tabName === 'obras') {
        document.getElementById('obrasTab').classList.add('active');
    }
}

// Cerrar sesión
function handleLogout() {
    if (confirm('¿Estás seguro que deseas cerrar sesión?')) {
        appState.user = null;
        appState.selectedCoro = null;
        appState.coreutas = [];
        appState.obras = [];
        
        document.getElementById('mainScreen').classList.remove('active');
        document.getElementById('loginScreen').classList.add('active');
        
        // Limpiar formulario
        document.getElementById('loginForm').reset();
    }
}

// Mostrar error
function showError(message) {
    const errorDiv = document.getElementById('loginError');
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
    
    setTimeout(() => {
        errorDiv.classList.remove('show');
    }, 5000);
}

// Mostrar loading
function showLoading(show) {
    const spinner = document.getElementById('loadingSpinner');
    if (show) {
        spinner.classList.add('active');
    } else {
        spinner.classList.remove('active');
    }
}

// Formatear tamaño de archivo
function formatFileSize(bytes) {
    if (!bytes) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Cerrar modales al hacer click fuera
window.onclick = function(event) {
    const pdfModal = document.getElementById('pdfModal');
    const audioModal = document.getElementById('audioModal');
    
    // Si se hace click en el fondo del modal (no en el contenido)
    if (event.target === pdfModal) {
        window.closePdfModal();
    }
    if (event.target === audioModal) {
        window.closeAudioModal();
    }
}

// Prevenir que el modal se cierre al hacer scroll
document.addEventListener('DOMContentLoaded', function() {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.addEventListener('touchmove', function(e) {
            // Permitir scroll solo dentro del contenido del modal
            if (e.target.closest('.modal-content')) {
                return;
            }
            e.preventDefault();
        }, { passive: false });
    });
});
