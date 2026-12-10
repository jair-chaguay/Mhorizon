<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('consultantes', function(Blueprint $table){
            if(!Schema::hasColumn('consultantes', 'titulo')){
                $table->string('titulo', 30)->nullable()->after('nombres');
            }
            if (!Schema::hasColumn('consultantes', 'ciudad')) {
                $table->string('ciudad', 100)->nullable()->after('empresa');
            }
        });
    }

    public function down(): void
    {
        Schema::table('consultantes', function (Blueprint $table){
            $table->dropColumn(['titulo', 'ciudad']);
        });
    }
};