<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('drivers', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 120);
            $table->string('phone', 30);
            $table->string('license_number', 40);
            $table->string('license_type', 20)->default('SIM A');
            $table->string('status', 20)->default('available')->index();
            $table->unsignedInteger('daily_commission_rate')->default(150000);
            $table->string('address', 255)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::table('bookings', function (Blueprint $table): void {
            $table->foreignId('driver_id')
                ->nullable()
                ->after('car_id')
                ->constrained('drivers')
                ->nullOnDelete();

            $table->unsignedInteger('driver_commission_amount')
                ->default(0)
                ->after('driver_fee_total');
            $table->string('driver_commission_status', 20)
                ->default('pending')
                ->after('driver_commission_amount');
            $table->timestamp('driver_commission_paid_at')
                ->nullable()
                ->after('driver_commission_status');

            $table->string('payment_gateway', 30)
                ->nullable()
                ->after('payment_method');
            $table->string('payment_reference', 100)
                ->nullable()
                ->index()
                ->after('payment_gateway');
            $table->string('payment_checkout_url', 500)
                ->nullable()
                ->after('payment_reference');
            $table->timestamp('payment_expires_at')
                ->nullable()
                ->after('payment_checkout_url');
            $table->string('payment_gateway_status', 40)
                ->nullable()
                ->after('payment_expires_at');
            $table->timestamp('payment_paid_at')
                ->nullable()
                ->after('payment_gateway_status');

            $table->index(['driver_id', 'status', 'start_date', 'end_date'], 'bookings_driver_schedule_index');
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table): void {
            $table->dropIndex('bookings_driver_schedule_index');
            $table->dropForeign(['driver_id']);
            $table->dropIndex(['payment_reference']);
            $table->dropColumn([
                'driver_id',
                'driver_commission_amount',
                'driver_commission_status',
                'driver_commission_paid_at',
                'payment_gateway',
                'payment_reference',
                'payment_checkout_url',
                'payment_expires_at',
                'payment_gateway_status',
                'payment_paid_at',
            ]);
        });

        Schema::dropIfExists('drivers');
    }
};
