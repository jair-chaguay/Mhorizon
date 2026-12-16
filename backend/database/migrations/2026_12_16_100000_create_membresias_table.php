<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Membresía tributaria: una por RUC. Empieza con 30 días de prueba gratis desde el registro; después la
// activación (pago) la registra el equipo a mano. Todo lo nuevo va en tablas propias: no toca las consultas ni los pagos de antes.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('membresias', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('usuario_id')->nullable()->index();   // acceso al Portal de Miembros (rol 4)
            $table->string('ruc', 13)->unique();
            $table->string('nombre');
            $table->string('empresa');
            $table->string('correo')->unique();
            $table->string('telefono', 50);
            $table->string('telefono_normalizado', 20)->nullable()->index();
            $table->string('ciudad', 100);
            $table->string('perfil', 100);
            // prueba = el período en curso es la prueba gratis · pago = el equipo registró un pago
            $table->string('origen', 10)->default('prueba');
            // Interruptor manual del equipo: desactivada = no puede hacer consultas aunque tenga días
            $table->boolean('activa')->default(true);
            $table->unsignedSmallInteger('limite_consultas')->default(10);
            // Consultas que el equipo agrega a mano en el período en curso (se reinician al activar un período nuevo)
            $table->unsignedSmallInteger('consultas_extra')->default(0);
            $table->timestamp('periodo_inicia_at');
            $table->timestamp('periodo_vence_at');
            $table->timestamp('gracia_hasta_at')->nullable();   // solo con pago: vencimiento + 10 días para pagar de nuevo
            $table->timestamp('ultimo_pago_at')->nullable();
            $table->text('notas')->nullable();
            $table->timestamps();
        });

        Schema::create('membresia_eventos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('membresia_id')->constrained('membresias')->cascadeOnDelete();
            // registro | pago | reactivacion | desactivacion | consultas
            $table->string('tipo', 20);
            $table->string('detalle')->nullable();
            $table->unsignedBigInteger('usuario_id')->nullable();   // quien del equipo lo hizo (null = el cliente)
            $table->timestamp('vence_at')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->unsignedBigInteger('membresia_id')->nullable()->index()->after('usuario_id');
        });
    }

    public function down(): void
    {
        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->dropIndex(['membresia_id']);
            $table->dropColumn('membresia_id');
        });
        Schema::dropIfExists('membresia_eventos');
        Schema::dropIfExists('membresias');
    }
};
