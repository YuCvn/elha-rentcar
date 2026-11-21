<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasIndex('users', ['role'])) {
                $table->index('role', 'users_role_index');
            }
        });

        Schema::table('cars', function (Blueprint $table) {
            if (! Schema::hasIndex('cars', ['category'])) {
                $table->index('category', 'cars_category_index');
            }

            if (! Schema::hasIndex('cars', ['status'])) {
                $table->index('status', 'cars_status_index');
            }
        });

        Schema::table('bookings', function (Blueprint $table) {
            if (! Schema::hasIndex('bookings', ['start_date'])) {
                $table->index('start_date', 'bookings_start_date_index');
            }

            if (! Schema::hasIndex('bookings', ['end_date'])) {
                $table->index('end_date', 'bookings_end_date_index');
            }

            if (! Schema::hasIndex('bookings', ['status'])) {
                $table->index('status', 'bookings_status_index');
            }

            if (! Schema::hasIndex('bookings', ['payment_status'])) {
                $table->index('payment_status', 'bookings_payment_status_index');
            }

            if (! Schema::hasIndex('bookings', ['car_id', 'status', 'start_date', 'end_date'])) {
                $table->index(['car_id', 'status', 'start_date', 'end_date'], 'bookings_schedule_lookup_idx');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasIndex('users', 'users_role_index')) {
                $table->dropIndex('users_role_index');
            }
        });

        Schema::table('cars', function (Blueprint $table) {
            if (Schema::hasIndex('cars', 'cars_category_index')) {
                $table->dropIndex('cars_category_index');
            }

            if (Schema::hasIndex('cars', 'cars_status_index')) {
                $table->dropIndex('cars_status_index');
            }
        });

        Schema::table('bookings', function (Blueprint $table) {
            if (Schema::hasIndex('bookings', 'bookings_start_date_index')) {
                $table->dropIndex('bookings_start_date_index');
            }

            if (Schema::hasIndex('bookings', 'bookings_end_date_index')) {
                $table->dropIndex('bookings_end_date_index');
            }

            if (Schema::hasIndex('bookings', 'bookings_status_index')) {
                $table->dropIndex('bookings_status_index');
            }

            if (Schema::hasIndex('bookings', 'bookings_payment_status_index')) {
                $table->dropIndex('bookings_payment_status_index');
            }

            if (Schema::hasIndex('bookings', 'bookings_schedule_lookup_idx')) {
                $table->dropIndex('bookings_schedule_lookup_idx');
            }
        });
    }
};
