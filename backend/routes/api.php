<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\RolController;
use App\Http\Controllers\Api\UsuarioController;
use App\Http\Controllers\Api\InformativoController;
use App\Http\Controllers\Api\ClienteController;
use App\Http\Controllers\Api\noticiasController;
use App\Http\Controllers\Api\DeclaracionController;
use App\Http\Controllers\Api\ContactoController;
use App\Http\Controllers\Api\BibliotecaController;
use App\Http\Controllers\Api\MembresiaController;
use App\Http\Controllers\Api\ConsultaTributariaController;
use App\Http\Controllers\Api\MisConsultoriasController;
use App\Http\Controllers\Api\ConsultaTributariaClienteController;
use App\Http\Controllers\Api\ConsultaSeguimientoController;
use App\Http\Controllers\Api\MailController;
use App\Http\Controllers\Api\ContactController;
use App\Http\Controllers\Api\ObligacionController;
use App\Http\Controllers\Api\MiembroController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\CorreoCalculadoraController;
use App\Http\Controllers\Api\PreguntaScoreController;
use App\Http\Controllers\Api\SitemapController;
use App\Http\Controllers\Api\CorreoInformativoController;
use App\Http\Controllers\Api\TrackingController;
use App\Http\Controllers\Api\LeadController;
use App\Http\Controllers\Api\ImapController;
use App\Http\Controllers\Api\CampaignController;
use App\Http\Controllers\Api\RemitenteController;
use App\Http\Controllers\Api\ConsultaTributariaAdminController;
use App\Http\Controllers\Api\PagoMembresiaController;
use App\Http\Controllers\Api\MembresiaRegistroController;
use App\Http\Controllers\Api\MembresiaAdminController;
use App\Http\Controllers\Api\MiembroMembresiaController;
use App\Http\Controllers\Api\SolicitudMembresiaController;
use App\Http\Controllers\Api\SesionController;


Route::get('/track/open', [TrackingController::class, 'trackOpen']);
Route::get('/track/click', [TrackingController::class, 'trackClick']);

Route::get('/track/register', [TrackingController::class, 'registerLead']);
Route::match(['get', 'post'], '/track/unsubscribe', [TrackingController::class, 'unsubscribe']);
//LOGIN
Route::post('/login', [AuthController::class, 'login']);
Route::get('/sitemap', [SitemapController::class, 'index']);

Route::post('/auth/forgot-password', [PasswordResetController::class, 'sendOtp']);
Route::post('/auth/verify-otp', [PasswordResetController::class, 'verifyOtp']);
Route::post('/auth/reset-password', [PasswordResetController::class, 'resetPassword']);

// Formulario público de la calculadora: es lo único de este bloque que sigue abierto
Route::post('/correoC', [CorreoCalculadoraController::class, 'store']);
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/consulta-tributaria/verificar', [ConsultaTributariaController::class, 'verificar']);
    Route::post('/consulta-tributaria', [ConsultaTributariaController::class, 'store']);
});

// Seguimiento de una consulta (enlace privado que llega por correo): aclaraciones e información faltante
// (cada límite lleva su propio prefijo para que no compartan el contador)
Route::prefix('consulta-tributaria/seguimiento/{token}')->group(function () {
    Route::get('/', [ConsultaSeguimientoController::class, 'show'])->middleware('throttle:30,1,seguimiento-ver');
    Route::post('/aclaracion', [ConsultaSeguimientoController::class, 'aclarar'])->middleware('throttle:5,1,seguimiento-enviar');
    Route::post('/completar', [ConsultaSeguimientoController::class, 'completar'])->middleware('throttle:5,1,seguimiento-enviar');
});

// Portal de miembros (rol 4)
Route::middleware(['auth:sanctum', 'rol:4'])->prefix('miembro')->group(function () {
    Route::get('/perfil', [MiembroController::class, 'perfil']);
    Route::put('/perfil', [MiembroController::class, 'actualizarPerfil']);
    Route::put('/password', [MiembroController::class, 'cambiarPassword']);
    Route::post('/logout', [AuthController::class, 'logout']);
    // Estado de su membresía y sus consultas
    Route::get('/membresia', [MiembroMembresiaController::class, 'index']);
    Route::get('/consultas/{id}/documento', [MiembroMembresiaController::class, 'documento']);
});

// Usuarios, clientes, roles y correos de la calculadora: antes estaban abiertos a cualquiera.
// Ahora piden sesión y, según la acción, el rol (1 colaborador, 2 cliente, 3 administrador)
Route::middleware('auth:sanctum')->group(function () {
    // Personal de MHORIZON (intranet)
    Route::middleware('rol:1,3')->group(function () {
        Route::get('/correoC', [CorreoCalculadoraController::class, 'index']);
        Route::get('/correoC/{id}', [CorreoCalculadoraController::class, 'show']);
        Route::delete('/correoC/{id}', [CorreoCalculadoraController::class, 'destroy']);

        Route::get('/rol', [RolController::class, 'index']);
        Route::get('/rol/{id}', [RolController::class, 'show']);

        Route::get('/cliente', [ClienteController::class, 'index']);
        Route::delete('/cliente/{id}', [ClienteController::class, 'destroy']);
         Route::get('/consultas-tributarias', [ConsultaTributariaAdminController::class, 'index']);
        Route::get('/consultas-tributarias/aclaraciones-pendientes', [ConsultaTributariaAdminController::class, 'aclaracionesPendientes']);
        Route::get('/consultas-tributarias/{id}', [ConsultaTributariaAdminController::class, 'show']);
        Route::put('/consultas-tributarias/{id}', [ConsultaTributariaAdminController::class, 'guardar']);
        Route::get('/consultas-tributarias/{id}/archivo/{indice}', [ConsultaTributariaAdminController::class, 'archivo']);
        Route::get('/consultas-tributarias/{id}/documento', [ConsultaTributariaAdminController::class, 'documento']);
        Route::post('/consultas-tributarias/{id}/vista-previa', [ConsultaTributariaAdminController::class, 'vistaPrevia']);
        Route::post('/consultas-tributarias/{id}/enviar', [ConsultaTributariaAdminController::class, 'enviar']);
        Route::post('/consultas-tributarias/{id}/por-firmar', [ConsultaTributariaAdminController::class, 'porFirmar']);
        Route::post('/consultas-tributarias/{id}/firma/preparar', [ConsultaTributariaAdminController::class, 'prepararFirma']);
        Route::post('/consultas-tributarias/{id}/firma/enviar', [ConsultaTributariaAdminController::class, 'enviarFirmado']);
        Route::post('/consultas-tributarias/{id}/solicitar-informacion', [ConsultaTributariaAdminController::class, 'solicitarInformacion']);
        Route::put('/consultas-tributarias/{id}/aclaraciones/{aclaracion}', [ConsultaTributariaAdminController::class, 'guardarAclaracion']);
        Route::post('/consultas-tributarias/{id}/aclaraciones/{aclaracion}/enviar', [ConsultaTributariaAdminController::class, 'enviarAclaracion']);
        Route::get('/usuario', [UsuarioController::class, 'index']);
        // Borrar un archivo de la biblioteca de un cliente
        Route::delete('/deleteDocumento/{id}', [BibliotecaController::class, 'deleteDocumento']);
        Route::get('/mis-consultorias', [MisConsultoriasController::class, 'index']);
        Route::post('/mis-consultorias', [MisConsultoriasController::class, 'store']);
        Route::get('/mis-consultorias/{id}/documento', [MisConsultoriasController::class, 'documento']);

        // Membresías tributarias: clientes registrados, su prueba de 30 días, activar y desactivar
        Route::get('/membresias', [MembresiaAdminController::class, 'index']);
        Route::post('/membresias', [MembresiaAdminController::class, 'crear']);
        // Compra directa: solicitudes que esperan que el equipo las acepte
        Route::get('/membresias/solicitudes', [SolicitudMembresiaController::class, 'index']);
        Route::post('/membresias/solicitudes/{id}/aceptar', [SolicitudMembresiaController::class, 'aceptar']);
        Route::post('/membresias/solicitudes/{id}/rechazar', [SolicitudMembresiaController::class, 'rechazar']);
        Route::get('/membresias/usuarios', [MembresiaAdminController::class, 'usuarios']);
        Route::get('/membresias/{id}', [MembresiaAdminController::class, 'show']);
        Route::post('/membresias/{id}/activar', [MembresiaAdminController::class, 'activar']);
        Route::post('/membresias/{id}/desactivar', [MembresiaAdminController::class, 'desactivar']);
        Route::post('/membresias/{id}/consultas', [MembresiaAdminController::class, 'agregarConsultas']);
        Route::put('/membresias/{id}/notas', [MembresiaAdminController::class, 'notas']);
        Route::post('/membresias/{id}/cliente', [\App\Http\Controllers\Api\MembresiaClienteController::class, 'convertir']);
    });

    // Solo administradores (Gestor de Usuarios)
    Route::middleware('rol:3')->group(function () {
        Route::post('/rol', [RolController::class, 'store']);
        Route::put('/rol/{id}', [RolController::class, 'update']);
        Route::delete('/rol/{id}', [RolController::class, 'destroy']);

        Route::post('/usuario', [UsuarioController::class, 'store']);
        Route::delete('/usuario/{id}', [UsuarioController::class, 'destroy']);

        // Borrar una consulta de Consultorías: solo administradores
        Route::delete('/consultas-tributarias/{id}', [ConsultaTributariaAdminController::class, 'destroy']);

        // Consultorías del equipo: lo que cada colaborador consultó desde "Mis Consultorías"
        Route::get('/consultorias-equipo', [\App\Http\Controllers\Api\ConsultoriasEquipoController::class, 'index']);
        Route::get('/consultorias-equipo/{id}/documento', [\App\Http\Controllers\Api\ConsultoriasEquipoController::class, 'documento']);
    });

    // Portal Cliente: lo usan los clientes con servicios (rol 2) y los miembros de la membresía (rol 4).
    // Sus consultas de consultoría y, si tiene membresía, su estado
    Route::middleware('rol:2,4')->group(function () {
        Route::get('/mi-membresia', [MiembroMembresiaController::class, 'index']);
        // Activar, renovar o pedir más consultas: el equipo envía la factura y activa con el pago confirmado
        Route::post('/mi-membresia/solicitud', [MiembroMembresiaController::class, 'solicitar'])->middleware('throttle:6,1,membresia-solicitud');
        Route::get('/mis-consultas', [ConsultaTributariaClienteController::class, 'index']);
        Route::get('/mis-consultas/{id}/documento', [ConsultaTributariaClienteController::class, 'documento']);
        Route::get('/mis-consultas/{id}/archivo/{indice}', [ConsultaTributariaClienteController::class, 'archivo']);
        // Ajustes de cuenta: solo su correo y su contraseña, confirmando con la contraseña actual
        Route::put('/mi-cuenta', [\App\Http\Controllers\Api\MiCuentaController::class, 'actualizar'])->middleware('throttle:10,1,mi-cuenta');
    });

    // Personal, o el propio cliente / usuario: el controlador revisa a quién pertenece
    Route::get('/cliente/{id}', [ClienteController::class, 'show']);
    Route::get('/biblioteca/arbol/{cliente_id}', [BibliotecaController::class, 'getArbolBiblioteca']);
    Route::get('/usuario/{id}', [UsuarioController::class, 'show']);
    Route::put('/usuario/{id}', [UsuarioController::class, 'update']);
});


Route::middleware('auth:sanctum')->group(function () {
    Route::get('/tracking/dashboard', [TrackingController::class, 'getDashboardData']);
    Route::post('/leads/etiquetas', [LeadController::class, 'agregarEtiquetaManual']);
    Route::post('/leads/etiquetas/remove', [LeadController::class, 'quitarEtiqueta']);
    Route::post('/leads/delete', [LeadController::class, 'eliminarProspecto']);
    Route::get('/campaign/fase1', [CampaignController::class, 'estadoFase1']);
    Route::post('/campaign/fase1/iniciar', [CampaignController::class, 'iniciarFase1']);

    // CRM: prospectos, agente IMAP y campañas (solo con sesión iniciada)
    Route::get('/leads', [LeadController::class, 'index']);
    Route::post('/leads/upload', [LeadController::class, 'uploadCsv']);
    Route::post('/leads/update', [LeadController::class, 'actualizarContacto']);
    Route::post('/leads/fases', [LeadController::class, 'cambiarFlujoFases']);
    Route::get('/imap/status', [ImapController::class, 'getStatus']);
    Route::post('/imap/toggle', [ImapController::class, 'toggleStatus']);
    Route::post('/campaign/manual', [CampaignController::class, 'encolarEnvioManual']);
    Route::post('/campaign/ia', [CampaignController::class, 'lanzarCampanaIA']);
    Route::post('/campaign/alias', [CampaignController::class, 'guardarAlias']);
    Route::post('/campaign/eliminar', [CampaignController::class, 'eliminarCampanas']);
    Route::post('/campaign/prueba', [CampaignController::class, 'enviarPrueba']);
    Route::get('/campaign/reutilizables', [CampaignController::class, 'reutilizables']);
    Route::get('/campaign/diseno', [CampaignController::class, 'diseno']);
    Route::get('/remitentes', [RemitenteController::class, 'index']);
    Route::post('/remitentes', [RemitenteController::class, 'store']);
    Route::delete('/remitentes/{id}', [RemitenteController::class, 'destroy']);


    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/cliente', [ClienteController::class, 'store']);
    Route::get('/descargar-archivo', function (Request $request) {
        $request->validate(['ruta' => 'required|string']);
        
        $rutaArchivo = $request->query('ruta'); 

        if (!Storage::disk('public')->exists($rutaArchivo)) {
            return response()->json(['error' => 'Archivo no encontrado'], 404);
        }

        return Storage::disk('public')->download($rutaArchivo);
    });

    // En api.php (dentro de tu grupo middleware auth:sanctum)
    Route::post('/leads/delete-by-tag', [LeadController::class, 'eliminarProspectosPorEtiqueta']);


    Route::get('/user', function (Request $request) {
        return $request->user();
    });
    Route::put('/usuario/{id}/password', [UsuarioController::class, 'updatePassword']);
    Route::put('/biblioteca/carpeta/{tipo}/{id}', [BibliotecaController::class, 'updateCarpeta']);
    Route::put('/cliente/{id}', [ClienteController::class, 'update']);
    Route::get('/cliente/{id}/obligaciones', [ObligacionController::class, 'indexCliente']);
    Route::post('/obligacion', [ObligacionController::class, 'store']);
    Route::put('/obligacion/{id}/toggle', [ObligacionController::class, 'toggleEstado']);
    Route::delete('/obligacion/{id}', [ObligacionController::class, 'destroy']);
    Route::post('/leads/etiquetas/remove-bulk', [LeadController::class, 'quitarEtiquetaMasiva']);

    Route::get('/preguntas-score', [PreguntaScoreController::class, 'obtenerPreguntas']);
    Route::post('/clientes/{id}/evaluar-score', [ClienteController::class, 'evaluarScore']);

    Route::post('/informativo', [InformativoController::class, 'store']);
    Route::put('/informativo/{id}', [InformativoController::class, 'update']);
    Route::delete('/informativo/{id}', [InformativoController::class, 'destroy']);

    Route::get('/noticia/{id}', [noticiasController::class, 'show']);
    Route::post('/noticia', [noticiasController::class, 'store']);
    Route::put('/noticia/{id}', [noticiasController::class, 'update']);
    Route::delete('/noticia/{id}', [noticiasController::class, 'destroy']);

    Route::get('/contacto', [ContactoController::class, 'index']);
    Route::get('/contacto/{id}', [ContactoController::class, 'show']);
    Route::put('/contacto/{id}', [ContactoController::class, 'update']);
    Route::delete('/contacto/{id}', [ContactoController::class, 'destroy']);


    Route::post('/biblioteca/periodo', [BibliotecaController::class, 'storePeriodo']);
    Route::post('/biblioteca/subcarpeta', [BibliotecaController::class, 'storeSubcarpeta']);
    Route::post('/biblioteca/upload-documento', [BibliotecaController::class, 'uploadDocumento']);
    Route::delete('/biblioteca/carpeta/{tipo}/{id}', [BibliotecaController::class, 'deleteCarpeta']);
    Route::put('/obligacion/{id}', [ObligacionController::class, 'update']);
    Route::post('/informativo/upload-imagen-editor', [InformativoController::class, 'uploadEditorImage']);

    Route::get('/clientes/biblioteca', [ClienteController::class, 'indexBiblioteca']);

    Route::post('/biblioteca/upload-obligacion', [BibliotecaController::class, 'uploadDocumentoObligacion']);
});

Route::post('/enviar-solicitud', [ContactController::class, 'sendEmail']);

Route::get('/noticia', [noticiasController::class, 'index']);
Route::get('/informativo', [InformativoController::class, 'index']);
Route::get('/informativo/{id}', [InformativoController::class, 'show']);

Route::post('/correo-informativo', [CorreoInformativoController::class, 'store']);
Route::get('/correo-informativo', [CorreoInformativoController::class, 'index']);

Route::post('/membresia/solicitar', [MembresiaController::class, 'solicitar']);

// Membresía tributaria: registro con 30 días de prueba, "Ingresar mi RUC" y consulta de un miembro (cada límite con su prefijo)
Route::post('/membresia/registro', [MembresiaRegistroController::class, 'registrar'])->middleware('throttle:10,1,membresia-registro');
Route::post('/membresia/contratar', [SolicitudMembresiaController::class, 'contratar'])->middleware('throttle:10,1,membresia-contratar');
Route::post('/membresia/ruc', [MembresiaRegistroController::class, 'verificar'])->middleware('throttle:20,1,membresia-ruc');
Route::post('/membresia/consulta', [MembresiaRegistroController::class, 'consultar'])->middleware('throttle:10,1,membresia-consulta');
Route::post('/membresia/datos', [MembresiaRegistroController::class, 'actualizarDatos'])->middleware('throttle:10,1,membresia-datos');
Route::post('/membresia/solicitud', [MembresiaRegistroController::class, 'solicitar'])->middleware('throttle:5,1,membresia-solicitud-chat');
// Quién tiene la sesión iniciada (todos los roles): indicador del sitio público y chat sin pedir el RUC
Route::get('/sesion', [SesionController::class, 'show'])->middleware('auth:sanctum');
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/membresia/pago/iniciar', [PagoMembresiaController::class, 'iniciar']);
    Route::post('/membresia/pago/confirmar', [PagoMembresiaController::class, 'confirmar']);
});
Route::post('/contacto', [ContactoController::class, 'store']);



Route::post('/enviar-factura', [MailController::class, 'enviarFactura']);