<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasIndex('cars', 'cars_license_plate_unique')) {
            Schema::table('cars', function (Blueprint $table): void {
                $table->dropUnique('cars_license_plate_unique');
            });
        }

        $driver = Schema::getConnection()->getDriverName();

        if (in_array($driver, ['sqlite', 'pgsql'], true)) {
            DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS cars_license_plate_active_unique ON cars (license_plate) WHERE deleted_at IS NULL');
        } elseif (in_array($driver, ['mysql', 'mariadb'], true)) {
            Schema::table('cars', function (Blueprint $table): void {
                if (! Schema::hasColumn('cars', 'active_license_plate')) {
                    $table->string('active_license_plate', 30)
                        ->nullable()
                        ->virtualAs('CASE WHEN deleted_at IS NULL THEN license_plate ELSE NULL END')
                        ->after('license_plate');
                }
                if (! Schema::hasIndex('cars', ['license_plate'])) {
                    $table->index('license_plate', 'cars_license_plate_index');
                }
                if (! Schema::hasIndex('cars', 'cars_active_license_plate_unique')) {
                    $table->unique('active_license_plate', 'cars_active_license_plate_unique');
                }
            });
        } else {
            Schema::table('cars', function (Blueprint $table): void {
                if (! Schema::hasIndex('cars', ['license_plate'])) {
                    $table->index('license_plate', 'cars_license_plate_index');
                }
            });
        }
    }

    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if (in_array($driver, ['sqlite', 'pgsql'], true)) {
            DB::statement('DROP INDEX IF EXISTS cars_license_plate_active_unique');
        } elseif (in_array($driver, ['mysql', 'mariadb'], true)) {
            Schema::table('cars', function (Blueprint $table): void {
                if (Schema::hasIndex('cars', 'cars_active_license_plate_unique')) {
                    $table->dropUnique('cars_active_license_plate_unique');
                }
                if (Schema::hasColumn('cars', 'active_license_plate')) {
                    $table->dropColumn('active_license_plate');
                }
                if (Schema::hasIndex('cars', 'cars_license_plate_index')) {
                    $table->dropIndex('cars_license_plate_index');
                }
            });
        } else {
            Schema::table('cars', function (Blueprint $table): void {
                if (Schema::hasIndex('cars', 'cars_license_plate_index')) {
                    $table->dropIndex('cars_license_plate_index');
                }
            });
        }

        Schema::table('cars', function (Blueprint $table): void {
            if (! Schema::hasIndex('cars', 'cars_license_plate_unique')) {
                $table->unique('license_plate', 'cars_license_plate_unique');
            }
        });
    }
};
