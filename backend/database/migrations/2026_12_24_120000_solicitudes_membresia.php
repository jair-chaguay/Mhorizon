<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Compra directa de la membresía (sin prueba): la solicitud espera aquí hasta que alguien del equipo la acepta en la intranet.
// Mientras tanto no existe ningún usuario ni membresía.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('solicitudes_membresia', function (Blueprint $table) {
            $table->id();
            $table->string('ruc', 13)->index();
            $table->string('empresa');
            $table->string('ciudad', 100);
            $table->string('nombre');
            $table->string('perfil', 50);
            $table->string('correo')->index();
            $table->string('telefono', 20);
            $table->string('telefono_normalizado', 20)->nullable();
            // Contraseña que eligió el cliente, ya cifrada. Se borra al atender la solicitud
            $table->string('password_hash')->nullable();
            $table->unsignedTinyInteger('meses');
            $table->json('precio'); // el detalle que vio el cliente, en centavos
            $table->string('estado', 20)->default('pendiente')->index(); // pendiente | aceptada | rechazada
            $table->string('motivo', 200)->nullable();
            $table->unsignedBigInteger('membresia_id')->nullable();
            $table->unsignedBigInteger('atendida_por')->nullable();
            $table->timestamp('atendida_at')->nullable();
            $table->timestamps();
        });

        Schema::table('membresias', function (Blueprint $table) {
            // Meses que el cliente eligió al pedir la activación o la renovación desde su portal
            $table->unsignedTinyInteger('solicitud_meses')->nullable()->after('solicitud_at');
            // Las consultas extra valen para el mes en que se agregaron
            $table->timestamp('consultas_extra_at')->nullable()->after('consultas_extra');
        });
    }

    public function down(): void
    {
        Schema::table('membresias', function (Blueprint $table) {
            $table->dropColumn(['solicitud_meses', 'consultas_extra_at']);
        });
        Schema::dropIfExists('solicitudes_membresia');
    }
};
