<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->unsignedBigInteger('usuario_id')->nullable()->index()->after('consultante_id');
        });
    }

    public function dow(): void
    {
        Schema::table('consultas_tributarias', function (Blueprint $table) {
            $table->dropIndex(['usuario_id']);
            $table->dropColumn('usuario_id');
        });
    }
};