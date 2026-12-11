<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->string('token', 64)->nullable()->unique()->after('id');
            $table->unsignedBigInteger('consulta_origen_id')->nullable()->index()->after('consultante_id');
            $table->text('informacion_faltante_ia')->nullable()->after('resumen_ia');
            $table->text('solicitud_informacion')->nullable()->after('informacion_faltante_ia');
            $table->timestamp('solicitud_enviada_at')->nullable()->after('solicitud_informacion');
            $table->unsignedBigInteger('solicitada_por')->nullable()->after('solicitud_enviada_at');
        });

        // Las consultas que ya existían también reciben su enlace
        DB::table('consultas_tributarias')->whereNull('token')->orderBy('id')->each(function ($c) {
            DB::table('consultas_tributarias')->where('id', $c->id)->update(['token' => Str::random(48)]);
        });

        Schema::create('consulta_aclaraciones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('consulta_id')->constrained('consultas_tributarias')->cascadeOnDelete();
            $table->text('pregunta');
            $table->string('estado', 20)->default('pendiente')->index(); // pendiente | procesando | por_revisar | enviada | error
            $table->text('respuesta_ia')->nullable();
            $table->text('respuesta')->nullable();                      // la que edita el revisor (texto simple)
            $table->boolean('fuera_de_tema')->default(false);           // la IA cree que es una consulta nueva
            $table->text('resumen_ia')->nullable();
            $table->unsignedBigInteger('enviada_por')->nullable();
            $table->timestamp('respondida_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consulta_aclaraciones');
        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->dropUnique(['token']);
            $table->dropIndex(['consulta_origen_id']);
            $table->dropColumn(['token', 'consulta_origen_id', 'informacion_faltante_ia', 'solicitud_informacion', 'solicitud_enviada_at', 'solicitada_por']);
        });
    }
};
