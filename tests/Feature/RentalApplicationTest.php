<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Car;
use App\Models\Driver;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use SimpleXMLElement;
use Tests\TestCase;
use ZipArchive;

class RentalApplicationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo(Carbon::create(2026, 11, 1, 9, 0, 0, 'Asia/Jakarta'));
    }

    public function test_initial_database_has_zero_bookings_and_fifteen_available_cars(): void
    {
        $this->get(route('home'));

        $this->assertSame(0, Booking::query()->count());
        $this->assertGreaterThanOrEqual(15, Car::query()->where('status', 'available')->count());
    }

    public function test_guest_can_create_public_booking_with_address_and_automatic_price_calculation(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $response = $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Dimas Saputra',
            'customer_phone' => '081299887766',
            'customer_address' => 'Jl. Otto Iskandardinata No. 45, Karanganyar, Subang',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-13',
            'with_driver' => true,
            'pickup_location' => 'Kantor Elha Subang',
            'return_location' => 'Kantor Elha Subang',
            'payment_method' => 'qris',
            'notes' => 'Jemput pagi jam 08.00',
        ]);

        $response->assertRedirect();

        $booking = Booking::query()->where('customer_name', 'Dimas Saputra')->first();
        $this->assertNotNull($booking);
        $this->assertSame('pending', $booking->status);
        $this->assertNull($booking->user_id);
        $this->assertSame('Jl. Otto Iskandardinata No. 45, Karanganyar, Subang', $booking->customer_address);
        $this->assertSame(3, $booking->total_days);
        $expectedTotal = ($car->price_per_day * 3) + ($car->with_driver_price * 3);
        $this->assertSame($expectedTotal, $booking->total_price);
    }

    public function test_marketing_can_only_see_their_own_transactions_and_other_marketing_cannot_see_or_modify_it(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        // 1. Guest order
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Customer Marketing A',
            'customer_phone' => '081111111111',
            'customer_address' => 'Subang Kota',
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-14',
            'with_driver' => false,
            'payment_method' => 'transfer_bank',
        ])->assertRedirect();

        $bookingA = Booking::query()->where('customer_name', 'Customer Marketing A')->firstOrFail();

        // Marketing A mengklaim & memverifikasi pesanan ini
        $marketingA = User::factory()->create(['role' => 'marketing', 'email' => 'mkt.a@elha.co.id']);
        $this->actingAs($marketingA);

        $verifyRes = $this->post(route('bookings.marketing.verify', $bookingA), [
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-14',
            'with_driver' => false,
            'pickup_location' => 'Kantor Elha Subang',
            'return_location' => 'Kantor Elha Subang',
            'payment_method' => 'transfer_bank',
            'payment_status' => 'dp',
            'marketing_notes' => 'Diverifikasi Marketing A',
        ]);
        $verifyRes->assertRedirect();
        $bookingA->refresh();
        $this->assertSame($marketingA->id, $bookingA->user_id);
        $this->assertSame('waiting_admin', $bookingA->status);

        // Marketing B login
        $marketingB = User::factory()->create(['role' => 'marketing', 'email' => 'mkt.b@elha.co.id']);
        $this->actingAs($marketingB);

        // Marketing B mengakses /bookings -> Booking A TIDAK boleh ada dalam daftar
        $responseB = $this->get(route('bookings.index'));
        $responseB->assertOk();
        $bookingsForB = $responseB->viewData('page')['props']['bookings'] ?? [];
        $idsForB = collect($bookingsForB)->pluck('id')->all();
        $this->assertNotContains($bookingA->id, $idsForB);

        // Marketing B mencoba memodifikasi pesanan milik Marketing A -> 403 Forbidden!
        $this->post(route('bookings.marketing.verify', $bookingA), [
            'customer_ktp_number' => '9999999999999999',
            'customer_sim_number' => '999999999999',
            'customer_kk_number' => '9999999999999999',
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-14',
            'payment_method' => 'transfer_bank',
            'payment_status' => 'paid',
        ])->assertForbidden();
    }

    public function test_confirmed_and_paid_transaction_is_locked_from_modification_and_deletion(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-LOCK-TEST',
            'user_id' => null,
            'car_id' => $car->id,
            'customer_name' => 'Pak Joko',
            'customer_phone' => '081234567890',
            'customer_address' => 'Subang',
            'customer_ktp_number' => '3213010101900001',
            'customer_sim_number' => '900113210001',
            'customer_kk_number' => '3213010101900002',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 800000,
            'status' => 'waiting_admin',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
        ]);

        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin);

        // Admin mengonfirmasi pesanan lunas
        $this->patch(route('bookings.admin.confirm', $booking))->assertRedirect();
        $booking->refresh();

        $this->assertSame('confirmed', $booking->status);
        $this->assertSame('paid', $booking->payment_status);
        $this->assertTrue($booking->checkIsLocked());
        $this->assertTrue($booking->is_locked);

        // Admin mencoba mengubah payment status atau membatalkan pesanan terkunci -> 403 Forbidden!
        $this->patch(route('bookings.status', $booking), [
            'status' => 'cancelled',
            'payment_status' => 'unpaid',
        ])->assertForbidden();

        // Admin mencoba menghapus transaksi yang sudah lunas dan dikonfirmasi -> 403 Forbidden!
        $this->delete(route('bookings.destroy', $booking))->assertForbidden();
        $this->assertNotNull(Booking::query()->find($booking->id));

        // Namun Admin tetap boleh melakukan serah terima operasional (ongoing -> completed)
        $this->patch(route('bookings.status', $booking), [
            'status' => 'ongoing',
            'payment_status' => 'paid',
        ])->assertRedirect();
        $this->assertSame('ongoing', $booking->fresh()?->status);

        $this->patch(route('bookings.status', $booking), [
            'status' => 'completed',
            'payment_status' => 'paid',
        ])->assertRedirect();
        $this->assertSame('completed', $booking->fresh()?->status);
    }

    public function test_marketing_cannot_edit_fleet_and_sees_only_available_cars(): void
    {
        $this->get(route('home'));

        $carAvailable = Car::query()->where('status', 'available')->firstOrFail();
        $carRented = Car::query()->where('id', '!=', $carAvailable->id)->firstOrFail();
        $carRented->update(['status' => 'rented']);

        $marketing = User::factory()->create(['role' => 'marketing']);
        $this->actingAs($marketing);

        // Marketing membuka /fleet -> Hanya menampilkan mobil available
        $resFleet = $this->get(route('fleet.index'));
        $resFleet->assertOk();
        $carsProp = $resFleet->viewData('page')['props']['cars'] ?? [];
        $statuses = collect($carsProp)->pluck('status')->unique()->all();
        $this->assertSame(['available'], $statuses);

        // Marketing dilarang menambah, mengedit, mengubah status, atau menghapus armada mobil
        $this->post(route('fleet.store'), [
            'name' => 'Mobil Baru Marketing',
            'brand' => 'Honda',
            'category' => 'MPV',
            'license_plate' => 'T 9999 MKT',
            'year' => 2026,
            'transmission' => 'Automatic',
            'fuel_type' => 'Bensin',
            'seats' => 7,
            'price_per_day' => 450000,
            'with_driver_price' => 150000,
            'status' => 'available',
        ])->assertForbidden();

        $this->put(route('fleet.update', $carAvailable), [
            'name' => 'Mobil Edit Marketing',
            'brand' => 'Toyota',
            'category' => 'MPV',
            'license_plate' => $carAvailable->license_plate,
            'year' => 2025,
            'transmission' => 'Automatic',
            'fuel_type' => 'Bensin',
            'seats' => 7,
            'price_per_day' => 500000,
            'with_driver_price' => 150000,
            'status' => 'available',
        ])->assertForbidden();

        $this->patch(route('fleet.status', $carAvailable), [
            'status' => 'maintenance',
        ])->assertForbidden();

        $this->delete(route('fleet.destroy', $carAvailable))->assertForbidden();
    }

    public function test_owner_cannot_modify_or_delete_transactions_and_only_views_them(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-OWNER-TEST',
            'user_id' => null,
            'car_id' => $car->id,
            'customer_name' => 'Ibu Maya',
            'customer_phone' => '081234567899',
            'customer_address' => 'Kalijati Subang',
            'start_date' => '2026-11-25',
            'end_date' => '2026-11-27',
            'total_days' => 2,
            'with_driver' => true,
            'pickup_location' => 'Kantor Elha',
            'return_location' => 'Kantor Elha',
            'car_price_per_day' => 450000,
            'driver_fee_total' => 300000,
            'total_price' => 1200000,
            'status' => 'waiting_admin',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
        ]);

        $owner = User::factory()->create(['role' => 'owner']);
        $this->actingAs($owner);

        // Owner bisa melihat /bookings (Read-Only)
        $this->get(route('bookings.index'))->assertOk();

        // Owner TIDAK bisa membuat pesanan transaksi manual
        $this->post(route('bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Order dari Owner',
            'customer_phone' => '081199998888',
            'start_date' => '2026-11-28',
            'end_date' => '2026-11-30',
        ])->assertForbidden();

        // Owner TIDAK bisa mengonfirmasi pesanan
        $this->patch(route('bookings.admin.confirm', $booking))->assertForbidden();

        // Owner TIDAK bisa mengubah status pesanan
        $this->patch(route('bookings.status', $booking), [
            'status' => 'confirmed',
        ])->assertForbidden();

        // Owner TIDAK bisa menghapus pesanan
        $this->delete(route('bookings.destroy', $booking))->assertForbidden();
    }

    public function test_only_owner_can_manage_users_and_export_monthly_report(): void
    {
        $owner = User::factory()->create(['role' => 'owner']);
        $admin = User::factory()->create(['role' => 'admin']);
        $marketing = User::factory()->create(['role' => 'marketing']);

        // Admin & Marketing tidak boleh mengakses halaman /users atau export laporan bulanan
        $this->actingAs($admin)->get(route('users.index'))->assertForbidden();
        $this->actingAs($marketing)->get(route('users.index'))->assertForbidden();
        $this->actingAs($admin)->get(route('reports.monthly.export'))->assertForbidden();

        // Owner bisa melihat daftar akun, mendaftarkan akun baru, mengubah role, menghapus akun, dan download laporan
        $this->actingAs($owner)->get(route('users.index'))->assertOk();

        $storeRes = $this->actingAs($owner)->post(route('users.store'), [
            'name' => 'Staf Marketing Baru',
            'email' => 'marketing.baru@elha.co.id',
            'phone' => '082115332233',
            'role' => 'marketing',
            'password' => 'password123',
        ]);
        $storeRes->assertRedirect();

        $newStaff = User::query()->where('email', 'marketing.baru@elha.co.id')->firstOrFail();
        $this->assertSame('marketing', $newStaff->role);
        $this->assertTrue($newStaff->hasVerifiedEmail());

        // Ubah role ke admin
        $this->actingAs($owner)->patch(route('users.role', $newStaff), [
            'role' => 'admin',
        ])->assertRedirect();
        $this->assertSame('admin', $newStaff->fresh()?->role);

        // Download file rekap bulanan (.csv)
        $exportRes = $this->actingAs($owner)->get(route('reports.monthly.export', ['month' => '2026-11']));
        $exportRes->assertOk();
        $this->assertStringContainsString('text/csv', (string) $exportRes->headers->get('Content-Type'));

        // Hapus akun staf
        $this->actingAs($owner)->delete(route('users.destroy', $newStaff))->assertRedirect();
        $this->assertNull(User::query()->find($newStaff->id));
    }

    public function test_mobile_android_api_v1_endpoints_work_properly(): void
    {
        $statsRes = $this->getJson('/api/v1/stats');
        $statsRes->assertOk()->assertJsonPath('status', 'success');

        $carsRes = $this->getJson('/api/v1/cars?status=available');
        $carsRes->assertOk()->assertJsonPath('status', 'success');

        $car = Car::query()->where('status', 'available')->firstOrFail();

        $createBookingRes = $this->postJson('/api/v1/bookings', [
            'car_id' => $car->id,
            'customer_name' => 'Pengguna Android Elha',
            'customer_phone' => '081987654321',
            'customer_address' => 'Jl. Otto Iskandardinata No. 45 Subang',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'with_driver' => true,
            'payment_method' => 'qris',
        ]);

        $createBookingRes->assertCreated()->assertJsonPath('status', 'success');

        $bookingCode = (string) $createBookingRes->json('data.booking_code');
        $lookupRes = $this->getJson("/api/v1/bookings/lookup/{$bookingCode}");
        $lookupRes->assertOk()->assertJsonPath('data.customer_name', 'Pengguna Android Elha');
    }

    public function test_quick_role_switcher_authenticates_target_roles_and_guest(): void
    {
        // Switch to Admin
        $resAdmin = $this->post(route('switch.role'), ['role' => 'admin']);
        $resAdmin->assertRedirect(route('dashboard'));
        $this->assertAuthenticated();
        $this->assertSame('admin', auth()->user()?->role);

        // Switch to Owner
        $resOwner = $this->post(route('switch.role'), ['role' => 'owner']);
        $resOwner->assertRedirect(route('dashboard'));
        $this->assertSame('owner', auth()->user()?->role);

        // Switch to Marketing
        $resMarketing = $this->post(route('switch.role'), ['role' => 'marketing']);
        $resMarketing->assertRedirect(route('dashboard'));
        $this->assertSame('marketing', auth()->user()?->role);

        // Switch to Guest -> Logs out and redirects to home
        $resGuest = $this->post(route('switch.role'), ['role' => 'guest']);
        $resGuest->assertRedirect(route('home'));
        $this->assertGuest();
    }

    public function test_invalid_verification_data_and_phone_numbers_are_rejected(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        // 1. Guest mencoba submit nomor telepon random tidak valid (contoh: 023)
        $resPhone = $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Budi Santoso',
            'customer_phone' => '023', // Nomor tidak valid!
            'customer_address' => 'Jl. Otista No. 10 Subang',
            'start_date' => now()->toDateString(),
            'end_date' => now()->addDays(2)->toDateString(),
        ]);
        $resPhone->assertSessionHasErrors(['customer_phone']);

        // 2. Marketing mencoba submit data KTP/SIM/KK tidak lengkap / tidak valid (contoh: 12)
        $booking = Booking::query()->create([
            'booking_code' => 'ELH-VAL-TEST',
            'car_id' => $car->id,
            'customer_name' => 'Valid User',
            'customer_phone' => '082115332233',
            'customer_address' => 'Subang',
            'start_date' => now()->toDateString(),
            'end_date' => now()->addDays(2)->toDateString(),
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Kantor',
            'return_location' => 'Kantor',
            'car_price_per_day' => 300000,
            'driver_fee_total' => 0,
            'total_price' => 600000,
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'payment_method' => 'transfer_bank',
        ]);

        $marketing = User::factory()->create(['role' => 'marketing']);
        $this->actingAs($marketing);

        $resVerify = $this->post(route('bookings.marketing.verify', $booking), [
            'customer_ktp_number' => '12', // Harus 16 digit
            'customer_sim_number' => '12', // Harus 12-16 digit
            'customer_kk_number' => '12', // Harus 16 digit
            'customer_address' => 'Alamat valid Subang',
            'start_date' => now()->toDateString(),
            'end_date' => now()->addDays(2)->toDateString(),
            'payment_method' => 'transfer_bank',
            'payment_status' => 'dp',
        ]);
        $resVerify->assertSessionHasErrors(['customer_ktp_number', 'customer_sim_number', 'customer_kk_number']);
    }

    public function test_admin_cannot_revert_to_pending_or_waiting_admin_and_dp_cannot_ongoing(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-OP-TEST',
            'car_id' => $car->id,
            'customer_name' => 'Penyewa DP',
            'customer_phone' => '082115332233',
            'customer_address' => 'Subang',
            'start_date' => now()->toDateString(),
            'end_date' => now()->addDays(2)->toDateString(),
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Kantor',
            'return_location' => 'Kantor',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 800000,
            'status' => 'confirmed',
            'confirmed_by_admin_at' => now(),
            'payment_status' => 'dp', // Status masih DP!
            'payment_method' => 'transfer_bank',
        ]);

        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin);

        // 1. Admin dilarang revert ke 'pending' atau 'waiting_admin'
        $this->patch(route('bookings.status', $booking), [
            'status' => 'pending',
        ])->assertStatus(422);

        $this->patch(route('bookings.status', $booking), [
            'status' => 'waiting_admin',
        ])->assertStatus(422);

        // 2. Mobil TIDAK BISA dijalankan jika baru DP -> Harus LUNAS dulu!
        $this->patch(route('bookings.status', $booking), [
            'status' => 'ongoing',
        ])->assertStatus(422);

        // 3. Pelunasan tagihan: ubah payment_status menjadi 'paid'
        $this->patch(route('bookings.status', $booking), [
            'payment_status' => 'paid',
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame('paid', $booking->payment_status);

        // 4. Setelah LUNAS, barulah mobil BISA dijalankan (ongoing)
        $this->patch(route('bookings.status', $booking), [
            'status' => 'ongoing',
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame('ongoing', $booking->status);
        $this->assertSame('rented', $car->fresh()?->status);
    }

    public function test_switching_from_marketing_to_admin_renders_admin_fleet_page_with_no_store_headers(): void
    {
        // 1. Switch ke Marketing dan akses /fleet -> harus render fleet/marketing + header no-store
        $this->post(route('switch.role'), ['role' => 'marketing'])
            ->assertRedirect(route('dashboard'));
        $this->assertSame('marketing', auth()->user()?->role);

        $marketingFleetRes = $this->get(route('fleet.index'));
        $marketingFleetRes->assertOk();
        $this->assertSame('fleet/marketing', $marketingFleetRes->viewData('page')['component']);
        $this->assertStringContainsString('no-store', (string) $marketingFleetRes->headers->get('Cache-Control'));

        // 2. Switch dari Marketing ke Admin dan akses /fleet -> harus render fleet/index + auth user role admin + header no-store
        $this->post(route('switch.role'), ['role' => 'admin'])
            ->assertRedirect(route('dashboard'));
        $this->assertSame('admin', auth()->user()?->role);

        $adminFleetRes = $this->get(route('fleet.index'));
        $adminFleetRes->assertOk();
        $adminPage = $adminFleetRes->viewData('page');
        $this->assertSame('fleet/index', $adminPage['component']);
        $this->assertSame('admin', $adminPage['props']['auth']['user']['role']);
        $this->assertStringContainsString('no-store', (string) $adminFleetRes->headers->get('Cache-Control'));

        // 3. Switch kembali ke Marketing -> harus kembali ke fleet/marketing
        $this->post(route('switch.role'), ['role' => 'marketing'])
            ->assertRedirect(route('dashboard'));
        $this->assertSame('marketing', auth()->user()?->role);

        $backToMarketingRes = $this->get(route('fleet.index'));
        $backToMarketingRes->assertOk();
        $this->assertSame('fleet/marketing', $backToMarketingRes->viewData('page')['component']);
    }

    public function test_customer_role_cannot_access_internal_dashboard_fleet_or_admin_actions(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-CUST-TEST',
            'car_id' => $car->id,
            'customer_name' => 'Pelanggan Biasa',
            'customer_phone' => '081234567890',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-21',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Kantor',
            'return_location' => 'Kantor',
            'car_price_per_day' => 300000,
            'driver_fee_total' => 0,
            'total_price' => 300000,
            'status' => 'waiting_admin',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
        ]);

        $customer = User::factory()->create(['role' => 'customer']);
        $this->actingAs($customer);

        $this->get(route('dashboard'))->assertForbidden();
        $this->get(route('fleet.index'))->assertForbidden();
        $this->get(route('bookings.index'))->assertForbidden();

        $this->post(route('fleet.store'), [
            'name' => 'Mobil Customer',
            'brand' => 'Toyota',
            'category' => 'MPV',
            'license_plate' => 'T 8888 CUS',
            'year' => 2025,
            'transmission' => 'Automatic',
            'fuel_type' => 'Bensin',
            'seats' => 7,
            'price_per_day' => 400000,
            'with_driver_price' => 150000,
            'status' => 'available',
        ])->assertForbidden();

        $this->patch(route('bookings.admin.confirm', $booking))->assertForbidden();
    }

    public function test_owner_monthly_export_supports_numeric_month_and_year_query_params(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        Booking::query()->create([
            'booking_code' => 'ELH-NOV-001',
            'car_id' => $car->id,
            'customer_name' => '=cmd|test',
            'customer_phone' => '081211112222',
            'customer_address' => 'Subang Kota',
            'start_date' => '2026-11-15',
            'end_date' => '2026-11-16',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Kantor',
            'return_location' => 'Kantor',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
        ]);

        Booking::query()->create([
            'booking_code' => 'ELH-OCT-001',
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Oktober',
            'customer_phone' => '081233334444',
            'customer_address' => 'Pagaden',
            'start_date' => '2026-10-10',
            'end_date' => '2026-10-11',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Kantor',
            'return_location' => 'Kantor',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
        ]);

        $owner = User::factory()->create(['role' => 'owner']);
        $response = $this->actingAs($owner)->get(route('reports.monthly.export', [
            'month' => '11',
            'year' => '2026',
        ]));

        $response->assertOk();
        $csvContent = $response->streamedContent();
        $this->assertStringContainsString('ELH-NOV-001', $csvContent);
        $this->assertStringContainsString("'=cmd|test", $csvContent);
        $this->assertStringNotContainsString('ELH-OCT-001', $csvContent);
    }

    public function test_sensitive_documents_are_stored_privately_authorized_and_cleaned_up_on_replace_or_delete(): void
    {
        Storage::fake('local');

        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-PRIV-001',
            'car_id' => $car->id,
            'customer_name' => 'Pelanggan Privat',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Pejuang 45 Subang',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Kantor Elha',
            'return_location' => 'Kantor Elha',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 800000,
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'payment_method' => 'transfer_bank',
        ]);

        $marketingA = User::factory()->create(['role' => 'marketing']);
        $marketingB = User::factory()->create(['role' => 'marketing']);
        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'owner']);
        $customer = User::factory()->create(['role' => 'customer']);

        $ktpV1 = UploadedFile::fake()->create('ktp_v1.jpg', 120, 'image/jpeg');
        $simV1 = UploadedFile::fake()->create('sim_v1.jpg', 120, 'image/jpeg');
        $kkV1 = UploadedFile::fake()->create('kk_v1.pdf', 150, 'application/pdf');
        $proofV1 = UploadedFile::fake()->create('bukti_v1.png', 120, 'image/png');

        $this->actingAs($marketingA)->post(route('bookings.marketing.verify', $booking), [
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'payment_method' => 'transfer_bank',
            'payment_status' => 'dp',
            'ktp_photo' => $ktpV1,
            'sim_photo' => $simV1,
            'kk_photo' => $kkV1,
            'payment_proof' => $proofV1,
        ])->assertRedirect();

        $booking->refresh();
        $oldKtpPath = (string) $booking->ktp_photo_url;
        $simPath = (string) $booking->sim_photo_url;
        $kkPath = (string) $booking->kk_photo_url;
        $proofPath = (string) $booking->payment_proof_url;

        // Pastikan disimpan di disk local (private), BUKAN di /uploads/bookings publik
        $this->assertStringStartsWith('bookings/ktp_', $oldKtpPath);
        Storage::disk('local')->assertExists($oldKtpPath);
        Storage::disk('local')->assertExists($simPath);
        Storage::disk('local')->assertExists($kkPath);
        Storage::disk('local')->assertExists($proofPath);

        // 1. Otorisasi akses dokumen:
        // - Marketing A (pemilik), Admin, dan Owner diizinkan (200 OK)
        $this->actingAs($marketingA)->get(route('bookings.documents.show', [$booking, 'ktp']))->assertOk();
        $this->actingAs($admin)->get(route('bookings.documents.show', [$booking, 'sim']))->assertOk();
        $this->actingAs($owner)->get(route('bookings.documents.show', [$booking, 'payment_proof']))->assertOk();

        // - Marketing B (bukan pemilik) dan Customer ditolak (403 Forbidden)
        $this->actingAs($marketingB)->get(route('bookings.documents.show', [$booking, 'ktp']))->assertForbidden();
        $this->actingAs($customer)->get(route('bookings.documents.show', [$booking, 'ktp']))->assertForbidden();

        // - Guest (tanpa login) diarahkan ke halaman login
        auth()->logout();
        $this->get(route('bookings.documents.show', [$booking, 'ktp']))->assertRedirect();

        // 2. Penggantian file dokumen menghapus file lama dari storage privat
        $ktpV2 = UploadedFile::fake()->create('ktp_v2.jpg', 120, 'image/jpeg');
        $this->actingAs($marketingA)->post(route('bookings.marketing.verify', $booking), [
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'payment_method' => 'transfer_bank',
            'payment_status' => 'dp',
            'ktp_photo' => $ktpV2,
        ])->assertRedirect();

        $booking->refresh();
        $newKtpPath = (string) $booking->ktp_photo_url;
        $this->assertNotSame($oldKtpPath, $newKtpPath);
        Storage::disk('local')->assertMissing($oldKtpPath);
        Storage::disk('local')->assertExists($newKtpPath);

        // 3. Penghapusan booking oleh Admin otomatis menghapus seluruh file dokumen dari storage privat
        $this->actingAs($admin)->delete(route('bookings.destroy', $booking))->assertRedirect();
        Storage::disk('local')->assertMissing($newKtpPath);
        Storage::disk('local')->assertMissing($simPath);
        Storage::disk('local')->assertMissing($kkPath);
        Storage::disk('local')->assertMissing($proofPath);
    }

    public function test_public_lookup_endpoints_mask_phone_and_strip_all_sensitive_identity_and_internal_fields(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-202611-SAFE',
            'car_id' => $car->id,
            'customer_name' => 'Rizky Pratama',
            'customer_phone' => '081298765432',
            'customer_email' => 'rizky.rahasia@example.com',
            'customer_address' => 'Jl. Rahasia Negara No. 99 Subang',
            'customer_identity_number' => '3213019999990001',
            'customer_ktp_number' => '3213019999990001',
            'customer_sim_number' => '900513219999',
            'customer_kk_number' => '3213018888880002',
            'ktp_photo_url' => 'bookings/ktp_secret.jpg',
            'sim_photo_url' => 'bookings/sim_secret.jpg',
            'kk_photo_url' => 'bookings/kk_secret.pdf',
            'payment_proof_url' => 'bookings/bukti_secret.png',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'total_days' => 2,
            'with_driver' => true,
            'pickup_location' => 'Kantor Elha Subang',
            'return_location' => 'Kantor Elha Subang',
            'car_price_per_day' => 450000,
            'driver_fee_total' => 300000,
            'total_price' => 1200000,
            'status' => 'waiting_admin',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
            'notes' => 'Catatan pribadi pelanggan',
            'marketing_notes' => 'Catatan internal rahasia staf marketing',
        ]);

        $forbiddenKeys = [
            'customer_ktp_number',
            'customer_sim_number',
            'customer_kk_number',
            'customer_identity_number',
            'customer_address',
            'customer_email',
            'ktp_photo_url',
            'sim_photo_url',
            'kk_photo_url',
            'payment_proof_url',
            'marketing_notes',
            'notes',
            'user_id',
        ];

        // 1. Cek endpoint Inertia publik: GET /?code=ELH-202611-SAFE
        $webRes = $this->get(route('home', ['code' => 'ELH-202611-SAFE']));
        $webRes->assertOk();
        $lookedUpWeb = $webRes->viewData('page')['props']['lookedUpBooking'] ?? null;
        $this->assertIsArray($lookedUpWeb);
        $this->assertSame('ELH-202611-SAFE', $lookedUpWeb['booking_code']);
        $this->assertSame('0812****5432', $lookedUpWeb['customer_phone']);

        foreach ($forbiddenKeys as $forbiddenKey) {
            $this->assertArrayNotHasKey($forbiddenKey, $lookedUpWeb, "Field sensitif {$forbiddenKey} bocor di GuestController::welcome!");
        }

        // 2. Cek endpoint REST API publik: GET /api/v1/bookings/lookup/ELH-202611-SAFE
        $apiRes = $this->getJson('/api/v1/bookings/lookup/ELH-202611-SAFE');
        $apiRes->assertOk()
            ->assertJsonPath('data.booking_code', 'ELH-202611-SAFE')
            ->assertJsonPath('data.customer_phone', '0812****5432');

        $lookedUpApi = $apiRes->json('data');
        $this->assertIsArray($lookedUpApi);
        foreach ($forbiddenKeys as $forbiddenKey) {
            $this->assertArrayNotHasKey($forbiddenKey, $lookedUpApi, "Field sensitif {$forbiddenKey} bocor di RentalApiController::lookupBooking!");
        }
    }

    public function test_api_v1_enforces_business_rules_honeypot_and_hides_internal_metrics(): void
    {
        $statsRes = $this->getJson('/api/v1/stats');
        $statsRes->assertOk();
        $statsData = $statsRes->json('data');
        $this->assertIsArray($statsData);
        $this->assertArrayHasKey('total_cars', $statsData);
        $this->assertArrayHasKey('available_cars', $statsData);
        $this->assertArrayNotHasKey('total_bookings', $statsData);
        $this->assertArrayNotHasKey('active_bookings', $statsData);
        $this->assertArrayNotHasKey('rented_cars', $statsData);
        $this->assertArrayNotHasKey('maintenance_cars', $statsData);

        $car = Car::query()->where('status', 'available')->firstOrFail();

        // 1. Tolak jika format nomor HP tidak valid atau alamat kosong di API
        $this->postJson('/api/v1/bookings', [
            'car_id' => $car->id,
            'customer_name' => 'Tester API',
            'customer_phone' => '12345',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['customer_phone', 'customer_address']);

        // 2. Tolak jika mobil berstatus maintenance di API
        $car->update(['status' => 'maintenance']);
        $this->postJson('/api/v1/bookings', [
            'car_id' => $car->id,
            'customer_name' => 'Tester API',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Otista No. 12 Subang',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['car_id']);

        $car->update(['status' => 'available']);

        // 3. Tolak jika field honeypot (website) terisi oleh bot di API maupun Web
        $this->postJson('/api/v1/bookings', [
            'car_id' => $car->id,
            'customer_name' => 'Bot Spam',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Otista No. 12 Subang',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'website' => 'https://spam-bot.invalid',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['website']);

        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Bot Spam Web',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Otista No. 12 Subang',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'website' => 'https://spam-bot.invalid',
        ])->assertSessionHasErrors(['website']);
    }

    public function test_authorization_hardening_owner_self_demotion_image_url_and_security_headers(): void
    {
        $owner = User::factory()->create(['role' => 'owner']);
        $admin = User::factory()->create(['role' => 'admin']);
        $marketing = User::factory()->create(['role' => 'marketing']);
        $customer = User::factory()->create(['role' => 'customer']);

        // 1. /android-guide hanya boleh diakses Admin & Owner, ditolak untuk Marketing & Customer
        $this->actingAs($admin)->get(route('android.guide'))->assertOk();
        $this->actingAs($owner)->get(route('android.guide'))->assertOk();
        $this->actingAs($marketing)->get(route('android.guide'))->assertForbidden();
        $this->actingAs($customer)->get(route('android.guide'))->assertForbidden();

        // 2. Owner dilarang menurunkan role akunnya sendiri (Self-Demotion) atau menghapus dirinya sendiri
        $this->actingAs($owner)->patch(route('users.role', $owner), [
            'role' => 'admin',
        ])->assertForbidden();
        $this->assertSame('owner', $owner->fresh()?->role);

        $this->actingAs($owner)->delete(route('users.destroy', $owner))->assertForbidden();
        $this->assertNotNull(User::query()->find($owner->id));

        // 3. Validasi image_url wajib berupa URL http/https yang valid
        $this->actingAs($admin)->post(route('fleet.store'), [
            'name' => 'Mobil URL Rusak',
            'brand' => 'Toyota',
            'category' => 'MPV',
            'license_plate' => 'T 7777 BAD',
            'year' => 2025,
            'transmission' => 'Automatic',
            'fuel_type' => 'Bensin',
            'seats' => 7,
            'price_per_day' => 450000,
            'with_driver_price' => 150000,
            'status' => 'available',
            'image_url' => 'javascript:alert(1)',
        ])->assertSessionHasErrors(['image_url']);

        // 4. Pastikan HTTP Security Headers terpasang & HSTS/CSP menyesuaikan environment
        $homeRes = $this->get(route('home'));
        $homeRes->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $this->assertNull($homeRes->headers->get('Strict-Transport-Security'));
        $this->assertNotEmpty($homeRes->headers->get('Content-Security-Policy'));

        try {
            $this->app['env'] = 'production';
            $prodRes = $this->get('https://localhost/');
            $prodRes->assertOk()
                ->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
            $this->assertStringNotContainsString("'unsafe-eval'", (string) $prodRes->headers->get('Content-Security-Policy'));
        } finally {
            $this->app['env'] = 'testing';
        }
    }

    public function test_double_booking_is_prevented_and_pre_booking_on_rented_car_for_future_dates_succeeds(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        // 1. Pelanggan pertama memesan plat spesifik untuk 10-13 November 2026
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Pertama',
            'customer_phone' => '081211112222',
            'customer_address' => 'Jl. Otista No. 10 Subang',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-13',
            'plate_option' => 'specific',
        ])->assertRedirect();

        // 2. Pelanggan kedua mencoba memesan plat yang sama pada tanggal yang bentrok (12-15 November 2026) -> Ditolak!
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Bentrok Web',
            'customer_phone' => '081233334444',
            'customer_address' => 'Jl. Otista No. 20 Subang',
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-15',
            'plate_option' => 'specific',
        ])->assertSessionHasErrors(['car_id']);

        // Begitu pula via REST API pada tanggal bentrok -> 422
        $this->postJson('/api/v1/bookings', [
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Bentrok API',
            'customer_phone' => '081233334444',
            'customer_address' => 'Jl. Otista No. 20 Subang',
            'start_date' => '2026-11-11',
            'end_date' => '2026-11-12',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['car_id']);

        // 3. Namun Pre-Booking untuk minggu berikutnya (20-22 November 2026) ketika mobil sedang berstatus 'rented' -> BERHASIL!
        $car->update(['status' => 'rented']);
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Pre-Booking Minggu Depan',
            'customer_phone' => '081255556666',
            'customer_address' => 'Jl. Pejuang 45 Subang',
            'start_date' => '2026-11-20',
            'end_date' => '2026-11-22',
            'plate_option' => 'specific',
        ])->assertSessionHasNoErrors()
            ->assertRedirect();

        $preBooked = Booking::query()->where('customer_name', 'Penyewa Pre-Booking Minggu Depan')->first();
        $this->assertNotNull($preBooked);
        $this->assertSame($car->id, $preBooked->car_id);
    }

    public function test_deleting_car_uses_soft_deletes_and_preserves_booking_history_and_owner_revenue(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-HIST-001',
            'car_id' => $car->id,
            'customer_name' => 'Pelanggan Historis',
            'customer_phone' => '081277778888',
            'customer_address' => 'Subang Kota',
            'start_date' => '2026-11-01',
            'end_date' => '2026-11-03',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Kantor Elha',
            'return_location' => 'Kantor Elha',
            'car_price_per_day' => 500000,
            'driver_fee_total' => 0,
            'total_price' => 1000000,
            'status' => 'completed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'owner']);

        // Admin menghapus mobil dari katalog armada
        $resDelete = $this->actingAs($admin)->delete(route('fleet.destroy', $car));
        $resDelete->assertRedirect();

        // Pastikan flash toast juga di-bridge ke inertia.flash_data
        $this->assertNotEmpty(session('inertia.flash_data.toast.message'));

        // Mobil ter-soft-delete dari daftar aktif, tetapi riwayat booking & relasi car tetap utuh!
        $this->assertSoftDeleted('cars', ['id' => $car->id]);
        $preservedBooking = Booking::query()->with('car')->find($booking->id);
        $this->assertNotNull($preservedBooking);
        $this->assertNotNull($preservedBooking->car);
        $this->assertSame($car->license_plate, $preservedBooking->car->license_plate);

        // Laporan CSV Owner tetap mencatat transaksi dan omzet dari mobil yang sudah dihapus
        $csvRes = $this->actingAs($owner)->get(route('reports.monthly.export', ['month' => '2026-11']));
        $csvRes->assertOk();
        $csvText = $csvRes->streamedContent();
        $this->assertStringContainsString('ELH-HIST-001', $csvText);
        $this->assertStringContainsString($car->license_plate, $csvText);
    }

    public function test_custom_dp_amount_past_date_rejection_and_overtime_calculation_work_accurately(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        // 1. Tanggal masa lalu (sebelum hari ini 2026-11-01) wajib ditolak di Web maupun API
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Masa Lalu',
            'customer_phone' => '081211112222',
            'customer_address' => 'Jl. Otista No. 10 Subang',
            'start_date' => '2020-05-10',
            'end_date' => '2020-05-12',
        ])->assertSessionHasErrors(['start_date']);

        $this->postJson('/api/v1/bookings', [
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Masa Lalu API',
            'customer_phone' => '081211112222',
            'customer_address' => 'Jl. Otista No. 10 Subang',
            'start_date' => '2020-05-10',
            'end_date' => '2020-05-12',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['start_date']);

        // 2. Perhitungan jam ambil & jam kembali dengan overtime (misal ambil 08:00, kembali besoknya 11:00 = 1 hari + 3 jam overtime @ 10%/jam)
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Overtime',
            'customer_phone' => '081299990000',
            'customer_address' => 'Jl. Pejuang 45 Subang',
            'start_date' => '2026-11-15',
            'end_date' => '2026-11-16',
            'pickup_time' => '08:00',
            'return_time' => '11:00',
            'with_driver' => false,
            'plate_option' => 'specific',
        ])->assertRedirect();

        $bookingOvertime = Booking::query()->where('customer_name', 'Penyewa Overtime')->firstOrFail();
        $expectedOvertime = 3 * (int) round($car->price_per_day * 0.10);
        $this->assertSame(1, $bookingOvertime->total_days);
        $this->assertSame($expectedOvertime, $bookingOvertime->overtime_fee);
        $this->assertSame($car->price_per_day + $expectedOvertime, $bookingOvertime->total_price);

        // 3. Verifikasi Marketing dengan DP aktual non-50% (misal Rp 300.000) -> tercatat akurat di laporan Owner
        $marketing = User::factory()->create(['role' => 'marketing']);
        $owner = User::factory()->create(['role' => 'owner']);

        $this->actingAs($marketing)->post(route('bookings.marketing.verify', $bookingOvertime), [
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'start_date' => '2026-11-15',
            'end_date' => '2026-11-16',
            'pickup_time' => '08:00',
            'return_time' => '11:00',
            'payment_method' => 'transfer_bank',
            'payment_status' => 'dp',
            'dp_amount' => 300000,
        ])->assertRedirect();

        $bookingOvertime->refresh();
        $this->assertSame(300000, $bookingOvertime->dp_amount);
        $this->assertSame(300000, $bookingOvertime->paid_amount);
        $this->assertSame(300000, $bookingOvertime->getEffectiveDpAmount());

        $ownerDash = $this->actingAs($owner)->get(route('dashboard'));
        $ownerDash->assertOk();
        $this->assertSame(300000, $ownerDash->viewData('page')['props']['stats']['dp_revenue']);
    }

    public function test_state_machine_transitions_and_owner_fleet_read_only_are_strictly_enforced(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'owner']);

        // 1. Owner hanya Read-Only di /fleet (tidak boleh tambah, edit, ubah status, atau hapus armada)
        $this->actingAs($owner)->post(route('fleet.store'), [
            'name' => 'Mobil Owner',
            'brand' => 'Toyota',
            'category' => 'MPV',
            'license_plate' => 'T 1111 OWN',
            'year' => 2025,
            'transmission' => 'Automatic',
            'fuel_type' => 'Bensin',
            'seats' => 7,
            'price_per_day' => 450000,
            'with_driver_price' => 150000,
            'status' => 'available',
        ])->assertForbidden();

        $this->actingAs($owner)->put(route('fleet.update', $car), [
            'name' => 'Edit Owner',
            'brand' => $car->brand,
            'category' => $car->category,
            'license_plate' => $car->license_plate,
            'year' => $car->year,
            'transmission' => $car->transmission,
            'fuel_type' => $car->fuel_type,
            'seats' => $car->seats,
            'price_per_day' => $car->price_per_day,
            'with_driver_price' => $car->with_driver_price,
            'status' => 'available',
        ])->assertForbidden();

        $this->actingAs($owner)->patch(route('fleet.status', $car), ['status' => 'maintenance'])->assertForbidden();
        $this->actingAs($owner)->delete(route('fleet.destroy', $car))->assertForbidden();

        // 2. Admin TIDAK BISA mengonfirmasi booking yang masih 'pending' (belum diverifikasi Marketing / belum ada KTP/SIM/KK)
        $pendingBooking = Booking::query()->create([
            'booking_code' => 'ELH-STATE-001',
            'car_id' => $car->id,
            'customer_name' => 'Pelanggan Pending',
            'customer_phone' => '081212341234',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-18',
            'end_date' => '2026-11-19',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Kantor',
            'return_location' => 'Kantor',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'payment_method' => 'transfer_bank',
        ]);

        $this->actingAs($admin)->patch(route('bookings.admin.confirm', $pendingBooking))->assertStatus(422);

        // 3. Admin TIDAK BISA melompat langsung dari 'confirmed' ke 'completed' tanpa melewati 'ongoing'
        $pendingBooking->update([
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'status' => 'waiting_admin',
            'payment_status' => 'dp',
            'dp_amount' => 200000,
            'paid_amount' => 200000,
        ]);

        $this->actingAs($admin)->patch(route('bookings.admin.confirm', $pendingBooking))->assertRedirect();
        $this->assertSame('confirmed', $pendingBooking->fresh()?->status);

        $this->actingAs($admin)->patch(route('bookings.status', $pendingBooking), [
            'status' => 'completed',
        ])->assertStatus(422);

        // 4. Pembatalan dengan status pembayaran 'refunded' diizinkan ketika status 'cancelled'
        $this->actingAs($admin)->patch(route('bookings.status', $pendingBooking), [
            'status' => 'cancelled',
            'payment_status' => 'refunded',
        ])->assertRedirect();

        $pendingBooking->refresh();
        $this->assertSame('cancelled', $pendingBooking->status);
        $this->assertSame('refunded', $pendingBooking->payment_status);
        $this->assertSame(0, $pendingBooking->paid_amount);
    }

    public function test_bast_handover_return_checklist_and_printable_invoice_receipt_agreement_work_properly(): void
    {
        Storage::fake('local');

        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $marketingA = User::factory()->create(['role' => 'marketing']);
        $marketingB = User::factory()->create(['role' => 'marketing']);
        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'owner']);
        $customer = User::factory()->create(['role' => 'customer']);

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-202611-BAST',
            'user_id' => $marketingA->id,
            'car_id' => $car->id,
            'customer_name' => 'PT Maju Bersama Subang',
            'customer_phone' => '081288889999',
            'customer_address' => 'Kawasan Industri Subang Smartpolitan',
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'start_date' => '2026-11-22',
            'end_date' => '2026-11-24',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Pool Elha Subang',
            'return_location' => 'Pool Elha Subang',
            'car_price_per_day' => 500000,
            'driver_fee_total' => 0,
            'total_price' => 1000000,
            'paid_amount' => 1000000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        // 1. Owner & Marketing dilarang menginput BAST
        $this->actingAs($owner)->post(route('bookings.admin.bast', $booking), [
            'initial_odometer' => 45000,
        ])->assertForbidden();

        // 2. Admin mencatat BAST Serah Terima Awal (Check-Out) + transisi ke 'ongoing'
        $handoverPhoto = UploadedFile::fake()->create('kondisi_awal.jpg', 120, 'image/jpeg');
        $this->actingAs($admin)->post(route('bookings.admin.bast', $booking), [
            'initial_odometer' => 45000,
            'initial_fuel_level' => 'Penuh (100%)',
            'security_deposit' => 500000,
            'deposit_status' => 'held',
            'handover_notes' => 'Bodi mulus, ban serep lengkap',
            'handover_photo' => $handoverPhoto,
            'target_status' => 'ongoing',
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame('ongoing', $booking->status);
        $this->assertSame('rented', $car->fresh()?->status);
        $this->assertSame(45000, $booking->initial_odometer);
        $this->assertSame('Penuh (100%)', $booking->initial_fuel_level);
        $this->assertSame(500000, $booking->security_deposit);
        $this->assertSame('held', $booking->deposit_status);
        Storage::disk('local')->assertExists((string) $booking->handover_photo_url);

        // 3. Validasi odometer akhir < odometer awal wajib ditolak
        $this->actingAs($admin)->post(route('bookings.admin.bast', $booking), [
            'final_odometer' => 44900,
        ])->assertSessionHasErrors(['final_odometer']);

        // 4. Admin mencatat BAST Pengembalian (Check-In) + denda kerusakan/overtime + transisi ke 'completed'
        $returnPhoto = UploadedFile::fake()->create('kondisi_akhir.jpg', 120, 'image/jpeg');
        $this->actingAs($admin)->post(route('bookings.admin.bast', $booking), [
            'final_odometer' => 45380,
            'final_fuel_level' => '3/4 (75%)',
            'penalty_fee' => 150000,
            'deposit_status' => 'returned',
            'damage_notes' => 'Selisih BBM 1 bar (Rp 150.000)',
            'return_photo' => $returnPhoto,
            'target_status' => 'completed',
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame('completed', $booking->status);
        $this->assertSame('available', $car->fresh()?->status);
        $this->assertSame(45380, $booking->final_odometer);
        $this->assertSame(150000, $booking->penalty_fee);
        $this->assertSame(1150000, $booking->total_price);
        Storage::disk('local')->assertExists((string) $booking->return_photo_url);

        // 5. Halaman cetak dokumen resmi (Invoice, Kwitansi, Perjanjian Sewa & BAST)
        $invRes = $this->actingAs($admin)->get(route('bookings.print.document', [$booking, 'invoice']));
        $invRes->assertOk();
        $this->assertSame('INV/ELH/202611/BAST', $invRes->viewData('page')['props']['serialNumber']);

        $kwtRes = $this->actingAs($owner)->get(route('bookings.print.document', [$booking, 'receipt']));
        $kwtRes->assertOk();
        $this->assertSame('KWT/ELH/202611/BAST', $kwtRes->viewData('page')['props']['serialNumber']);

        $spkRes = $this->actingAs($marketingA)->get(route('bookings.print.document', [$booking, 'agreement']));
        $spkRes->assertOk();
        $this->assertSame('SPK/ELH/202611/BAST', $spkRes->viewData('page')['props']['serialNumber']);

        // Marketing B (bukan pemilik) & Customer ditolak mengakses dokumen cetak
        $this->actingAs($marketingB)->get(route('bookings.print.document', [$booking, 'invoice']))->assertForbidden();
        $this->actingAs($customer)->get(route('bookings.print.document', [$booking, 'invoice']))->assertForbidden();
    }

    public function test_operational_database_indexes_are_present(): void
    {
        $this->assertTrue(Schema::hasIndex('users', ['role']));
        $this->assertTrue(Schema::hasIndex('cars', ['category']));
        $this->assertTrue(Schema::hasIndex('cars', ['status']));
        $this->assertTrue(Schema::hasIndex('bookings', ['start_date']));
        $this->assertTrue(Schema::hasIndex('bookings', ['end_date']));
        $this->assertTrue(Schema::hasIndex('bookings', ['status']));
        $this->assertTrue(Schema::hasIndex('bookings', ['payment_status']));
        $this->assertTrue(Schema::hasIndex('bookings', ['car_id', 'status', 'start_date', 'end_date']));
    }

    public function test_pagination_metadata_and_slicing_work_across_web_and_api_endpoints(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $owner = User::factory()->create(['role' => 'owner', 'name' => 'Owner Pagination']);
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Admin Pagination']);

        for ($i = 1; $i <= 7; $i++) {
            User::factory()->create([
                'role' => 'marketing',
                'name' => sprintf('Staf Marketing %02d', $i),
            ]);

            Booking::query()->create([
                'booking_code' => sprintf('ELH-202611-P%03d', $i),
                'user_id' => $admin->id,
                'car_id' => $car->id,
                'customer_name' => "Penyewa Halaman {$i}",
                'customer_phone' => '081234567890',
                'customer_address' => 'Jl. Otista Subang',
                'start_date' => '2026-11-20',
                'end_date' => '2026-11-21',
                'total_days' => 1,
                'with_driver' => false,
                'pickup_location' => 'Pool Subang',
                'return_location' => 'Pool Subang',
                'car_price_per_day' => 300000,
                'driver_fee_total' => 0,
                'total_price' => 300000,
                'status' => 'pending',
                'payment_status' => 'unpaid',
                'payment_method' => 'transfer_bank',
            ]);
        }

        // 1. Paginasi /bookings (per_page=5, page=2 => 2 item)
        $bookingsRes = $this->actingAs($admin)->get(route('bookings.index', ['per_page' => 5, 'page' => 2]));
        $bookingsRes->assertOk();
        $bookingsProps = $bookingsRes->viewData('page')['props'];
        $this->assertCount(2, $bookingsProps['bookings']);
        $this->assertSame(2, $bookingsProps['pagination']['current_page']);
        $this->assertSame(2, $bookingsProps['pagination']['last_page']);
        $this->assertSame(7, $bookingsProps['pagination']['total']);

        // 2. Paginasi /fleet (15+ mobil, per_page=6, page=2 => 6 item)
        $fleetRes = $this->actingAs($admin)->get(route('fleet.index', ['per_page' => 6, 'page' => 2]));
        $fleetRes->assertOk();
        $fleetProps = $fleetRes->viewData('page')['props'];
        $this->assertCount(6, $fleetProps['cars']);
        $this->assertSame(2, $fleetProps['pagination']['current_page']);
        $this->assertGreaterThanOrEqual(3, $fleetProps['pagination']['last_page']);

        // 3. Paginasi /users (total staf termasuk seeder >= 9, per_page=5, page=2)
        $totalStaff = User::query()->whereIn('role', ['owner', 'admin', 'marketing'])->count();
        $expectedPageTwoUsers = min(5, max(0, $totalStaff - 5));
        $usersRes = $this->actingAs($owner)->get(route('users.index', ['per_page' => 5, 'page' => 2]));
        $usersRes->assertOk();
        $usersProps = $usersRes->viewData('page')['props'];
        $this->assertCount($expectedPageTwoUsers, $usersProps['users']);
        $this->assertSame(2, $usersProps['pagination']['current_page']);
        $this->assertSame($totalStaff, $usersProps['pagination']['total']);

        // 4. Paginasi REST API /api/v1/cars
        $apiCarsRes = $this->getJson('/api/v1/cars?per_page=5&page=2');
        $apiCarsRes->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('count', 5)
            ->assertJsonPath('pagination.current_page', 2)
            ->assertJsonPath('pagination.per_page', 5);
    }

    public function test_role_middleware_and_policies_enforce_strict_authorization_boundaries(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $owner = User::factory()->create(['role' => 'owner']);
        $admin = User::factory()->create(['role' => 'admin']);
        $marketingA = User::factory()->create(['role' => 'marketing']);
        $marketingB = User::factory()->create(['role' => 'marketing']);
        $customer = User::factory()->create(['role' => 'customer']);

        $bookingOwnedByA = Booking::query()->create([
            'booking_code' => 'ELH-202611-POL1',
            'user_id' => $marketingA->id,
            'car_id' => $car->id,
            'customer_name' => 'Pelanggan Policy',
            'customer_phone' => '081299991111',
            'customer_address' => 'Subang Kota',
            'start_date' => '2026-11-22',
            'end_date' => '2026-11-23',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Kantor Elha',
            'return_location' => 'Kantor Elha',
            'car_price_per_day' => 350000,
            'driver_fee_total' => 0,
            'total_price' => 350000,
            'status' => 'waiting_admin',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
        ]);

        // Verifikasi Laravel Gate / Policies secara langsung
        $this->assertTrue(Gate::forUser($admin)->allows('create', Car::class));
        $this->assertFalse(Gate::forUser($owner)->allows('create', Car::class));
        $this->assertFalse(Gate::forUser($marketingA)->allows('update', $car));
        $this->assertFalse(Gate::forUser($customer)->allows('viewAny', Booking::class));

        $this->assertTrue(Gate::forUser($marketingA)->allows('view', $bookingOwnedByA));
        $this->assertFalse(Gate::forUser($marketingB)->allows('view', $bookingOwnedByA));
        $this->assertTrue(Gate::forUser($admin)->allows('confirm', $bookingOwnedByA));
        $this->assertFalse(Gate::forUser($marketingA)->allows('confirm', $bookingOwnedByA));
        $this->assertFalse(Gate::forUser($owner)->allows('delete', $bookingOwnedByA));

        // Verifikasi route middleware memblokir akses ilegal sebelum masuk ke logika controller
        $this->actingAs($customer)->get(route('android.guide'))->assertForbidden();
        $this->actingAs($marketingA)->get(route('android.guide'))->assertForbidden();
        $this->actingAs($admin)->get(route('android.guide'))->assertOk();
        $this->actingAs($owner)->get(route('android.guide'))->assertOk();

        $this->actingAs($marketingA)->delete(route('bookings.destroy', $bookingOwnedByA))->assertForbidden();
        $this->actingAs($owner)->post(route('fleet.store'), [])->assertForbidden();
    }

    public function test_owner_csv_export_supports_structured_excel_and_financial_templates(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $owner = User::factory()->create(['role' => 'owner', 'name' => 'Pak Direktur']);
        $marketing = User::factory()->create(['role' => 'marketing', 'name' => 'Rina Marketing']);

        // 1. Transaksi aktif dengan DP, NIK 16 digit, catatan multi-baris, & potensi formula injection
        Booking::query()->create([
            'booking_code' => 'ELH-CSV-001',
            'user_id' => $marketing->id,
            'car_id' => $car->id,
            'customer_name' => '=cmd|test',
            'customer_phone' => '081234567890',
            'customer_address' => "Jl. Otista No. 1\nSubang Kota",
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-12',
            'pickup_time' => '08:00',
            'return_time' => '10:00',
            'total_days' => 2,
            'with_driver' => true,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 300000,
            'overtime_fee' => 80000,
            'penalty_fee' => 20000,
            'total_price' => 1200000,
            'dp_amount' => 450000,
            'paid_amount' => 450000,
            'security_deposit' => 500000,
            'deposit_status' => 'held',
            'initial_odometer' => 12500,
            'final_odometer' => 12850,
            'status' => 'confirmed',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
            'marketing_notes' => "Catatan 1\nCatatan 2",
        ]);

        // 2. Transaksi dibatalkan (tidak boleh masuk total kas/tagihan aktif)
        Booking::query()->create([
            'booking_code' => 'ELH-CSV-CANCEL',
            'user_id' => $marketing->id,
            'car_id' => $car->id,
            'customer_name' => 'Batal Sewa',
            'customer_phone' => '081399998888',
            'customer_address' => 'Pagaden Subang',
            'start_date' => '2026-11-14',
            'end_date' => '2026-11-15',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'status' => 'cancelled',
            'payment_status' => 'refunded',
            'payment_method' => 'qris',
        ]);

        // A. Template Lengkap + Format Excel (default)
        $excelRes = $this->actingAs($owner)->get(route('reports.monthly.export', [
            'month' => '11',
            'year' => '2026',
            'template' => 'detailed',
            'format' => 'excel',
        ]));
        $excelRes->assertOk();
        $excelCsv = $excelRes->streamedContent();

        $this->assertStringStartsWith("\xEF\xBB\xBFsep=;\r\n", $excelCsv);
        $this->assertStringContainsString('ELHA RENT CAR SUBANG', $excelCsv);
        $this->assertStringContainsString('RINGKASAN EKSEKUTIF PERIODE', $excelCsv);
        $this->assertStringContainsString('November 2026', $excelCsv);
        $this->assertStringContainsString('Laporan Lengkap (Operasional & Keuangan)', $excelCsv);
        $this->assertStringContainsString('0812-3456-7890', $excelCsv);
        $this->assertStringContainsString('3213 0115 0590 0001', $excelCsv);
        $this->assertStringContainsString("'=cmd|test", $excelCsv);
        $this->assertStringContainsString('Jl. Otista No. 1 | Subang Kota', $excelCsv);
        $this->assertStringContainsString('Catatan 1 | Catatan 2', $excelCsv);
        $this->assertStringContainsString('Terkonfirmasi', $excelCsv);
        $this->assertStringContainsString('Sudah DP', $excelCsv);
        $this->assertStringContainsString('Transfer Bank', $excelCsv);
        $this->assertStringContainsString('TOTAL (NON-BATAL)', $excelCsv);
        // Sisa tagihan = 1.200.000 - 450.000 = 750.000
        $this->assertStringContainsString(';1200000;450000;750000;', $excelCsv);

        // B. Template Ringkasan Keuangan + Format Standard CSV (Google Sheets)
        $financialRes = $this->actingAs($owner)->get(route('reports.monthly.export', [
            'month' => '2026-11',
            'template' => 'financial',
            'format' => 'standard',
        ]));
        $financialRes->assertOk();
        $financialCsv = $financialRes->streamedContent();

        $this->assertStringStartsWith("\xEF\xBB\xBF", $financialCsv);
        $this->assertStringNotContainsString('sep=;', $financialCsv);
        $this->assertStringContainsString('Ringkasan Keuangan (Akuntansi)', $financialCsv);
        $this->assertStringContainsString('"Subtotal Unit (Rp)","Biaya Sopir (Rp)","Overtime & Denda (Rp)","Total Tagihan (Rp)","Kas Masuk (Rp)","Sisa Tagihan (Rp)"', $financialCsv);
        $this->assertStringNotContainsString('NIK KTP', $financialCsv);
        $this->assertStringContainsString(',ELH-CSV-001,', $financialCsv);
    }

    public function test_bast_penalty_accounting_prevents_phantom_paid_revenue_and_locks_completed_editing(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'owner']);

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-BAST-ACC1',
            'car_id' => $car->id,
            'customer_name' => 'Pak Hendra',
            'customer_phone' => '081234560001',
            'customer_address' => 'Subang Kota',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-12',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 500000,
            'driver_fee_total' => 0,
            'total_price' => 1000000,
            'paid_amount' => 1000000,
            'status' => 'ongoing',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        // 1. Catat denda Rp 250.000 saat selesai TANPA mencentang denda sudah dibayar
        $this->actingAs($admin)->post(route('bookings.admin.bast', $booking), [
            'initial_odometer' => 10000,
            'final_odometer' => 10200,
            'penalty_fee' => 250000,
            'penalty_paid' => false,
            'target_status' => 'completed',
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame('completed', $booking->status);
        $this->assertSame(1250000, $booking->total_price);
        // Kas yang masuk TIDAK boleh naik ke 1.250.000 — tetap 1.000.000 & status bayar turun jadi 'dp' (parsial)
        $this->assertSame(1000000, $booking->paid_amount);
        $this->assertSame('dp', $booking->payment_status);

        // Laporan Owner: tidak mencatat kas fiktif di paid_revenue
        $ownerDash = $this->actingAs($owner)->get(route('dashboard'));
        $ownerDash->assertOk();
        $stats = $ownerDash->viewData('page')['props']['stats'];
        $this->assertSame(0, $stats['paid_revenue']);
        $this->assertSame(1000000, $stats['dp_revenue']);

        // 2. Pesanan yang sudah completed tidak boleh diubah ulang via POST /bast
        $this->actingAs($admin)->post(route('bookings.admin.bast', $booking), [
            'penalty_fee' => 999999,
        ])->assertStatus(422);

        // 3. Admin mencatat pelunasan sisa denda -> menjadi lunas penuh
        $this->actingAs($admin)->patch(route('bookings.status', $booking), [
            'payment_status' => 'paid',
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame('paid', $booking->payment_status);
        $this->assertSame(1250000, $booking->paid_amount);

        // 4. Transaksi kedua dengan penalty_paid = true -> langsung lunas penuh
        $bookingPaidPenalty = Booking::query()->create([
            'booking_code' => 'ELH-BAST-ACC2',
            'car_id' => $car->id,
            'customer_name' => 'Bu Sinta',
            'customer_phone' => '081234560002',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-15',
            'end_date' => '2026-11-16',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 500000,
            'driver_fee_total' => 0,
            'total_price' => 500000,
            'paid_amount' => 500000,
            'status' => 'ongoing',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        $this->actingAs($admin)->post(route('bookings.admin.bast', $bookingPaidPenalty), [
            'final_odometer' => 10500,
            'penalty_fee' => 100000,
            'penalty_paid' => true,
            'target_status' => 'completed',
        ])->assertRedirect();

        $bookingPaidPenalty->refresh();
        $this->assertSame('paid', $bookingPaidPenalty->payment_status);
        $this->assertSame(600000, $bookingPaidPenalty->paid_amount);
    }

    public function test_anti_double_booking_enforces_max_days_pending_expiry_walkin_rented_and_same_day_turnaround(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        // 1. Durasi pemesanan publik > 30 hari wajib ditolak (mencegah lockout tahunan)
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Pelaku Lockout',
            'customer_phone' => '081200001111',
            'customer_address' => 'Jl. Raya Subang',
            'start_date' => '2026-11-10',
            'end_date' => '2027-01-15',
            'plate_option' => 'specific',
        ])->assertSessionHasErrors(['end_date']);

        // 2. Pesanan pending yang sudah melewati masa hold > 2 jam tidak mengunci jadwal pelanggan lain
        Booking::query()->create([
            'booking_code' => 'ELH-EXPIRED-HOLD',
            'car_id' => $car->id,
            'customer_name' => 'Lead Kadaluarsa',
            'customer_phone' => '081200002222',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-12',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Kantor Elha',
            'return_location' => 'Kantor Elha',
            'car_price_per_day' => $car->price_per_day,
            'driver_fee_total' => 0,
            'total_price' => $car->price_per_day * 2,
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'payment_method' => 'transfer_bank',
            'created_at' => now()->subHours(3),
            'updated_at' => now()->subHours(3),
        ]);

        // Pelanggan asli berhasil memesan tanggal yang sama (kembali 12 Nov jam 08:00)
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Pelanggan Asli',
            'customer_phone' => '081200003333',
            'customer_address' => 'Jl. Otista No. 5 Subang',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-12',
            'pickup_time' => '08:00',
            'return_time' => '08:00',
            'plate_option' => 'specific',
        ])->assertRedirect();

        // 3. Same-day turnaround dengan jeda < 2 jam (12 Nov jam 09:00) -> Ditolak!
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Bentrok Jeda Pendek',
            'customer_phone' => '081200004444',
            'customer_address' => 'Jl. Otista No. 6 Subang',
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-13',
            'pickup_time' => '09:00',
            'return_time' => '08:00',
            'plate_option' => 'specific',
        ])->assertSessionHasErrors(['car_id']);

        // 4. Same-day turnaround dengan jeda >= 2 jam (12 Nov jam 15:00) -> Berhasil!
        $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Sore Hari',
            'customer_phone' => '081200005555',
            'customer_address' => 'Jl. Otista No. 7 Subang',
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-14',
            'pickup_time' => '15:00',
            'return_time' => '14:00',
            'plate_option' => 'specific',
        ])->assertSessionHasNoErrors()->assertRedirect();

        // 5. Unit berstatus manual 'rented' tanpa record booking memblokir sewa hari ini, tapi mengizinkan pre-booking tanggal mendatang
        $walkInCar = Car::query()->where('id', '!=', $car->id)->where('status', 'available')->firstOrFail();
        $walkInCar->update(['status' => 'rented']);

        $this->post(route('public.bookings.store'), [
            'car_id' => $walkInCar->id,
            'customer_name' => 'Penyewa Hari Ini',
            'customer_phone' => '081200006666',
            'customer_address' => 'Subang',
            'start_date' => now()->toDateString(),
            'end_date' => now()->addDays(1)->toDateString(),
            'plate_option' => 'specific',
        ])->assertSessionHasErrors(['car_id']);

        $this->post(route('public.bookings.store'), [
            'car_id' => $walkInCar->id,
            'customer_name' => 'Pre-Booking Minggu Depan',
            'customer_phone' => '081200007777',
            'customer_address' => 'Subang',
            'start_date' => now()->addDays(7)->toDateString(),
            'end_date' => now()->addDays(9)->toDateString(),
            'plate_option' => 'specific',
        ])->assertSessionHasNoErrors()->assertRedirect();
    }

    public function test_internal_booking_persists_payment_status_and_dp_amount(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->post(route('bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Tamu Walk-In DP',
            'customer_phone' => '081288887777',
            'customer_address' => 'Jl. Darmodiharjo Subang',
            'start_date' => '2026-11-18',
            'end_date' => '2026-11-20',
            'payment_method' => 'cash',
            'payment_status' => 'dp',
            'dp_amount' => 350000,
        ])->assertRedirect();

        $booking = Booking::query()->where('customer_name', 'Tamu Walk-In DP')->firstOrFail();
        $this->assertSame('dp', $booking->payment_status);
        $this->assertSame(350000, $booking->dp_amount);
        $this->assertSame(350000, $booking->paid_amount);
    }

    public function test_car_soft_delete_blocks_active_bookings_reuses_plate_and_supports_restore(): void
    {
        $this->get(route('home'));
        $admin = User::factory()->create(['role' => 'admin']);
        $car = Car::query()->where('status', 'available')->firstOrFail();
        $originalPlate = $car->license_plate;

        $activeBooking = Booking::query()->create([
            'booking_code' => 'ELH-CAR-ACTIVE',
            'car_id' => $car->id,
            'customer_name' => 'Penyewa Aktif',
            'customer_phone' => '081299998888',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-12',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => $car->price_per_day,
            'driver_fee_total' => 0,
            'total_price' => $car->price_per_day * 2,
            'status' => 'ongoing',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
        ]);

        // 1. Mobil dengan booking ongoing/confirmed tidak boleh dihapus
        $this->actingAs($admin)->delete(route('fleet.destroy', $car))->assertStatus(422);

        // Tandai selesai terlebih dahulu baru hapus -> berhasil diarsipkan
        $activeBooking->update(['status' => 'completed']);
        $this->actingAs($admin)->delete(route('fleet.destroy', $car))->assertRedirect();
        $this->assertSoftDeleted('cars', ['id' => $car->id]);

        // 2. Plat nomor yang sudah diarsipkan dapat didaftarkan ulang untuk unit pengganti
        $this->actingAs($admin)->post(route('fleet.store'), [
            'name' => 'Unit Pengganti Plat Sama',
            'brand' => 'Toyota',
            'category' => 'MPV',
            'license_plate' => $originalPlate,
            'year' => 2026,
            'transmission' => 'Automatic',
            'fuel_type' => 'Bensin',
            'seats' => 7,
            'price_per_day' => 450000,
            'with_driver_price' => 150000,
            'status' => 'available',
        ])->assertRedirect();

        $replacement = Car::query()->where('license_plate', $originalPlate)->firstOrFail();

        // 3. Memulihkan arsip saat plat masih dipakai unit aktif -> ditolak 422; setelah unit pengganti dihapus -> pulih
        $this->actingAs($admin)->post(route('fleet.restore', $car->id))->assertStatus(422);

        $replacement->delete();
        $this->actingAs($admin)->post(route('fleet.restore', $car->id))->assertRedirect();
        $this->assertNull($car->fresh()?->deleted_at);
    }

    public function test_server_side_search_and_status_filtering_work_across_pagination(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $owner = User::factory()->create(['role' => 'owner', 'name' => 'Owner Filter']);
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Admin Filter']);

        // Buat 22 pesanan terbaru (status completed ada di urutan ke-22 sehingga berada di halaman 2 tanpa filter)
        Booking::query()->create([
            'booking_code' => 'ELH-PAGE2-TARGET',
            'user_id' => $admin->id,
            'car_id' => $car->id,
            'customer_name' => 'Target Pencarian Unik',
            'customer_phone' => '081277776666',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-05',
            'end_date' => '2026-11-06',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Kantor',
            'return_location' => 'Kantor',
            'car_price_per_day' => 300000,
            'driver_fee_total' => 0,
            'total_price' => 300000,
            'status' => 'completed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'created_at' => now()->subDays(2),
        ]);

        for ($i = 1; $i <= 21; $i++) {
            Booking::query()->create([
                'booking_code' => sprintf('ELH-FILT-%03d', $i),
                'user_id' => $admin->id,
                'car_id' => $car->id,
                'customer_name' => "Penyewa Umum {$i}",
                'customer_phone' => '081211110000',
                'customer_address' => 'Subang',
                'start_date' => '2026-11-10',
                'end_date' => '2026-11-11',
                'total_days' => 1,
                'with_driver' => false,
                'pickup_location' => 'Kantor',
                'return_location' => 'Kantor',
                'car_price_per_day' => 300000,
                'driver_fee_total' => 0,
                'total_price' => 300000,
                'status' => 'pending',
                'payment_status' => 'unpaid',
                'payment_method' => 'transfer_bank',
            ]);
        }

        // Filter server-side pada halaman 1 langsung menemukan record di luar 20 baris pertama
        $bookingSearchRes = $this->actingAs($admin)->get(route('bookings.index', [
            'search' => 'Target Pencarian Unik',
            'status' => 'completed',
        ]));
        $bookingSearchRes->assertOk();
        $bookingProps = $bookingSearchRes->viewData('page')['props'];
        $this->assertCount(1, $bookingProps['bookings']);
        $this->assertSame('ELH-PAGE2-TARGET', $bookingProps['bookings'][0]['booking_code']);

        // Filter server-side /users
        User::factory()->create(['role' => 'marketing', 'name' => 'Zulfa Pencarian Khusus']);
        $userSearchRes = $this->actingAs($owner)->get(route('users.index', [
            'search' => 'Zulfa Pencarian',
            'role' => 'marketing',
        ]));
        $userSearchRes->assertOk();
        $userProps = $userSearchRes->viewData('page')['props'];
        $this->assertCount(1, $userProps['users']);
        $this->assertSame('Zulfa Pencarian Khusus', $userProps['users'][0]['name']);

        // Filter server-side /fleet?status=archived menampilkan unit yang di-soft-delete
        $archivedCar = Car::query()->where('id', '!=', $car->id)->firstOrFail();
        $archivedCar->delete();

        $fleetArchiveRes = $this->actingAs($admin)->get(route('fleet.index', [
            'status' => 'archived',
            'search' => $archivedCar->license_plate,
        ]));
        $fleetArchiveRes->assertOk();
        $fleetProps = $fleetArchiveRes->viewData('page')['props'];
        $this->assertCount(1, $fleetProps['cars']);
        $this->assertSame($archivedCar->id, $fleetProps['cars'][0]['id']);
    }

    public function test_owner_xlsx_export_generates_valid_styled_excel_workbook_for_detailed_and_financial_templates(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $owner = User::factory()->create(['role' => 'owner', 'name' => 'H. Elha']);
        $marketing = User::factory()->create(['role' => 'marketing', 'name' => 'Rian Marketing']);

        Booking::query()->create([
            'booking_code' => 'ELH-XLSX-001',
            'user_id' => $marketing->id,
            'car_id' => $car->id,
            'customer_name' => '=cmd|test',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Kosar Subang',
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-14',
            'total_days' => 4,
            'with_driver' => true,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 275000,
            'driver_fee_total' => 600000,
            'total_price' => 1700000,
            'paid_amount' => 1700000,
            'status' => 'completed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        Booking::query()->create([
            'booking_code' => 'ELH-XLSX-CANCEL',
            'user_id' => $marketing->id,
            'car_id' => $car->id,
            'customer_name' => 'Batal Sewa',
            'customer_phone' => '081399998888',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-15',
            'end_date' => '2026-11-16',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'status' => 'cancelled',
            'payment_status' => 'refunded',
            'payment_method' => 'qris',
        ]);

        // 1. Uji template 'detailed' format 'xlsx'
        $detailedRes = $this->actingAs($owner)->get(route('reports.monthly.export', [
            'month' => '11',
            'year' => '2026',
            'template' => 'detailed',
            'format' => 'xlsx',
        ]));
        $detailedRes->assertOk();
        $this->assertSame(
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            (string) $detailedRes->headers->get('Content-Type'),
        );
        $this->assertStringContainsString(
            'rekap-lengkap-elha-2026-11.xlsx',
            (string) $detailedRes->headers->get('Content-Disposition'),
        );

        $detailedBytes = $detailedRes->streamedContent();
        $tmpPath = tempnam(sys_get_temp_dir(), 'test_xlsx_');
        $this->assertNotFalse($tmpPath);

        try {
            file_put_contents($tmpPath, $detailedBytes);
            $zip = new ZipArchive;
            $this->assertTrue($zip->open($tmpPath) === true);

            foreach (['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml'] as $entry) {
                $this->assertNotFalse($zip->locateName($entry), "OOXML entry {$entry} missing");
            }

            $stylesXml = $zip->getFromName('xl/styles.xml');
            $sheetXml = $zip->getFromName('xl/worksheets/sheet1.xml');
            $zip->close();

            $this->assertIsString($stylesXml);
            $this->assertIsString($sheetXml);

            $parsedStyles = simplexml_load_string($stylesXml);
            $parsedSheet = simplexml_load_string($sheetXml);
            $this->assertInstanceOf(SimpleXMLElement::class, $parsedStyles);
            $this->assertInstanceOf(SimpleXMLElement::class, $parsedSheet);

            $this->assertStringContainsString('Rp ', $stylesXml);
            $this->assertStringContainsString('<cols>', $sheetXml);
            $this->assertStringContainsString('<autoFilter ', $sheetXml);
            $this->assertStringContainsString('<mergeCells ', $sheetXml);
            $this->assertStringContainsString('ELHA RENT CAR SUBANG', $sheetXml);
            $this->assertStringContainsString('RINGKASAN EKSEKUTIF PERIODE', $sheetXml);
            $this->assertStringContainsString('ELH-XLSX-001', $sheetXml);
            $this->assertStringContainsString('0812-3456-7890', $sheetXml);
            $this->assertStringContainsString('3213 0115 0590 0001', $sheetXml);
            $this->assertStringContainsString("'=cmd|test", $sheetXml);
            $this->assertStringContainsString('TOTAL (NON-BATAL)', $sheetXml);
            $this->assertStringContainsString('<v>1700000</v>', $sheetXml);
        } finally {
            @unlink($tmpPath);
        }

        // 2. Uji template 'financial' format 'xlsx'
        $financialRes = $this->actingAs($owner)->get(route('reports.monthly.export', [
            'month' => '2026-11',
            'template' => 'financial',
            'format' => 'xlsx',
        ]));
        $financialRes->assertOk();
        $this->assertStringContainsString(
            'ringkasan-keuangan-elha-2026-11.xlsx',
            (string) $financialRes->headers->get('Content-Disposition'),
        );

        $tmpFinancial = tempnam(sys_get_temp_dir(), 'test_fin_xlsx_');
        $this->assertNotFalse($tmpFinancial);

        try {
            file_put_contents($tmpFinancial, $financialRes->streamedContent());
            $zipFin = new ZipArchive;
            $this->assertTrue($zipFin->open($tmpFinancial) === true);
            $finSheetXml = $zipFin->getFromName('xl/worksheets/sheet1.xml');
            $zipFin->close();

            $this->assertIsString($finSheetXml);
            $this->assertInstanceOf(SimpleXMLElement::class, simplexml_load_string($finSheetXml));
            $this->assertStringContainsString('Ringkasan Keuangan (Akuntansi)', $finSheetXml);
            $this->assertStringNotContainsString('NIK KTP', $finSheetXml);
            $this->assertStringContainsString('ELH-XLSX-001', $finSheetXml);
        } finally {
            @unlink($tmpFinancial);
        }
    }

    public function test_verify_booking_rejects_confirmed_completed_and_cancelled_bookings(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $marketing = User::factory()->create(['role' => 'marketing']);

        $validPayload = [
            'car_id' => $car->id,
            'customer_ktp_number' => '3213011505900001',
            'customer_sim_number' => '900513210099',
            'customer_kk_number' => '3213010101150002',
            'customer_address' => 'Jl. Otista Subang Kota',
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-12',
            'pickup_time' => '08:00',
            'return_time' => '08:00',
            'with_driver' => false,
            'payment_method' => 'transfer_bank',
            'payment_status' => 'dp',
            'dp_amount' => 300000,
        ];

        $confirmedDp = Booking::query()->create([
            'booking_code' => 'ELH-21-CONF',
            'user_id' => $marketing->id,
            'car_id' => $car->id,
            'customer_name' => 'Confirmed DP',
            'customer_phone' => '081211110001',
            'customer_address' => 'Subang',
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-02',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'paid_amount' => 200000,
            'status' => 'confirmed',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        $completedPenalty = Booking::query()->create([
            'booking_code' => 'ELH-21-COMP',
            'user_id' => $marketing->id,
            'car_id' => $car->id,
            'customer_name' => 'Completed Denda',
            'customer_phone' => '081211110002',
            'customer_address' => 'Subang',
            'start_date' => '2026-12-03',
            'end_date' => '2026-12-04',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'penalty_fee' => 250000,
            'total_price' => 650000,
            'paid_amount' => 400000,
            'status' => 'completed',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        $cancelled = Booking::query()->create([
            'booking_code' => 'ELH-21-CANC',
            'user_id' => $marketing->id,
            'car_id' => $car->id,
            'customer_name' => 'Cancelled',
            'customer_phone' => '081211110003',
            'customer_address' => 'Subang',
            'start_date' => '2026-12-05',
            'end_date' => '2026-12-06',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'status' => 'cancelled',
            'payment_status' => 'unpaid',
            'payment_method' => 'transfer_bank',
        ]);

        foreach ([$confirmedDp, $completedPenalty, $cancelled] as $lockedStateBooking) {
            $this->actingAs($marketing)
                ->post(route('bookings.marketing.verify', $lockedStateBooking), $validPayload)
                ->assertForbidden();
        }

        $this->assertSame('confirmed', $confirmedDp->fresh()?->status);
        $this->assertSame('completed', $completedPenalty->fresh()?->status);
        $this->assertSame(250000, $completedPenalty->fresh()?->penalty_fee);
        $this->assertSame('cancelled', $cancelled->fresh()?->status);
    }

    public function test_delete_booking_rejects_ongoing_and_completed_and_admin_can_settle_bast_penalty(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $admin = User::factory()->create(['role' => 'admin']);

        $ongoingUnlocked = Booking::query()->create([
            'booking_code' => 'ELH-22-ONG',
            'user_id' => $admin->id,
            'car_id' => $car->id,
            'customer_name' => 'Ongoing DP',
            'customer_phone' => '081222220001',
            'customer_address' => 'Subang',
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-02',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'paid_amount' => 400000,
            'status' => 'ongoing',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
        ]);

        $completedUnpaidPenalty = Booking::query()->create([
            'booking_code' => 'ELH-22-COMP',
            'user_id' => $admin->id,
            'car_id' => $car->id,
            'customer_name' => 'Completed Penalty Unpaid',
            'customer_phone' => '081222220002',
            'customer_address' => 'Subang',
            'start_date' => '2026-12-03',
            'end_date' => '2026-12-04',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'penalty_fee' => 150000,
            'total_price' => 550000,
            'paid_amount' => 400000,
            'status' => 'completed',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        $this->actingAs($admin)->delete(route('bookings.destroy', $ongoingUnlocked))->assertForbidden();
        $this->actingAs($admin)->delete(route('bookings.destroy', $completedUnpaidPenalty))->assertForbidden();

        $this->assertNotNull(Booking::query()->find($ongoingUnlocked->id));
        $this->assertNotNull(Booking::query()->find($completedUnpaidPenalty->id));

        // Admin settles remaining BAST penalty via status update endpoint
        $this->actingAs($admin)->patch(route('bookings.status', $completedUnpaidPenalty), [
            'payment_status' => 'paid',
        ])->assertRedirect();

        $settled = $completedUnpaidPenalty->fresh();
        $this->assertNotNull($settled);
        $this->assertSame('paid', $settled->payment_status);
        $this->assertSame(550000, $settled->paid_amount);
        $this->assertTrue($settled->checkIsLocked());
    }

    public function test_inertia_requests_receive_json_error_payloads_for_403_422_and_429(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $owner = User::factory()->create(['role' => 'owner']);
        $admin = User::factory()->create(['role' => 'admin']);

        $completed = Booking::query()->create([
            'booking_code' => 'ELH-23-ERR',
            'user_id' => $admin->id,
            'car_id' => $car->id,
            'customer_name' => 'Error Payload Test',
            'customer_phone' => '081233330001',
            'customer_address' => 'Subang',
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-02',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 300000,
            'driver_fee_total' => 0,
            'total_price' => 300000,
            'status' => 'completed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
        ]);

        // 403 over X-Inertia
        $res403 = $this->actingAs($owner)->post(route('fleet.store'), [], ['X-Inertia' => 'true']);
        $res403->assertStatus(403)->assertJsonStructure(['message']);

        // 422 over X-Inertia
        $res422 = $this->actingAs($admin)->post(route('bookings.admin.bast', $completed), [], ['X-Inertia' => 'true']);
        $res422->assertStatus(422)->assertJsonStructure(['message']);

        // 429 over X-Inertia (lookup throttle is 20/min)
        $res429 = null;
        for ($i = 0; $i < 22; $i++) {
            $res429 = $this->get('/api/v1/bookings/lookup/ELH-MISSING', ['X-Inertia' => 'true']);
            if ($res429->status() === 429) {
                break;
            }
        }
        $this->assertNotNull($res429);
        $res429->assertStatus(429)->assertJsonStructure(['message']);
    }

    public function test_csv_export_normalizes_plus62_phone_without_excel_formula_prefix(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $owner = User::factory()->create(['role' => 'owner']);

        Booking::query()->create([
            'booking_code' => 'ELH-25-PHONE',
            'car_id' => $car->id,
            'customer_name' => 'Budi Santoso',
            'customer_phone' => '+6281234567890',
            'customer_address' => 'Subang Kota',
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-13',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 300000,
            'driver_fee_total' => 0,
            'total_price' => 300000,
            'status' => 'confirmed',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
        ]);

        $res = $this->actingAs($owner)->get(route('reports.monthly.export', [
            'month' => '11',
            'year' => '2026',
            'template' => 'detailed',
            'format' => 'excel',
        ]));

        $res->assertOk();
        $csv = $res->streamedContent();
        $this->assertStringContainsString('0812-3456-7890', $csv);
        $this->assertStringNotContainsString('+62 812-3456-7890', $csv);
    }

    public function test_bast_penalty_downward_revision_clamps_paid_amount_to_prevent_overpaid(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();
        $admin = User::factory()->create(['role' => 'admin']);

        $booking = Booking::query()->create([
            'booking_code' => 'ELH-26-REVISE',
            'user_id' => $admin->id,
            'car_id' => $car->id,
            'customer_name' => 'Revisi Denda',
            'customer_phone' => '081266660001',
            'customer_address' => 'Subang',
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-03',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 500000,
            'driver_fee_total' => 0,
            'overtime_fee' => 0,
            'penalty_fee' => 0,
            'total_price' => 1000000,
            'paid_amount' => 1000000,
            'status' => 'ongoing',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        // 1. Admin inputs penalty 500.000 and marks paid
        $this->actingAs($admin)->post(route('bookings.admin.bast', $booking), [
            'penalty_fee' => 500000,
            'penalty_paid' => true,
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame(1500000, $booking->total_price);
        $this->assertSame(1500000, $booking->paid_amount);
        $this->assertSame('paid', $booking->payment_status);

        // 2. Admin revises penalty downward to 200.000 without checking penalty_paid
        $this->actingAs($admin)->post(route('bookings.admin.bast', $booking), [
            'penalty_fee' => 200000,
            'penalty_paid' => false,
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame(1200000, $booking->total_price);
        $this->assertSame(1200000, $booking->paid_amount);
        $this->assertSame('paid', $booking->payment_status);
    }

    public function test_api_stats_exposes_internal_metrics_only_for_authenticated_staff_session(): void
    {
        $this->get(route('home'));
        $admin = User::factory()->create(['role' => 'admin']);

        // Guest sees public summary only
        $guestRes = $this->getJson('/api/v1/stats');
        $guestRes->assertOk()
            ->assertJsonMissingPath('data.rented_cars')
            ->assertJsonMissingPath('data.total_bookings');

        // Real web login sets session cookie for GET /api/v1/stats
        $this->post(route('login.store'), [
            'email' => $admin->email,
            'password' => 'password',
        ])->assertRedirect();

        $staffRes = $this->getJson('/api/v1/stats');
        $staffRes->assertOk()
            ->assertJsonStructure([
                'status',
                'data' => [
                    'total_cars',
                    'available_cars',
                    'rented_cars',
                    'maintenance_cars',
                    'total_bookings',
                    'active_bookings',
                ],
            ]);
    }

    public function test_public_payment_instructions_guest_proof_upload_and_midtrans_xendit_webhooks(): void
    {
        Storage::fake('local');
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        // 1. Guest membuat booking -> redirect ke halaman instruksi pembayaran resmi
        $createRes = $this->post(route('public.bookings.store'), [
            'car_id' => $car->id,
            'customer_name' => 'Rizky Pratama',
            'customer_phone' => '081277778888',
            'customer_address' => 'Jl. Otista No. 88, Subang',
            'start_date' => '2026-11-12',
            'end_date' => '2026-11-14',
            'pickup_time' => '08:00',
            'return_time' => '08:00',
            'payment_method' => 'qris',
        ]);

        $booking = Booking::query()->where('customer_name', 'Rizky Pratama')->firstOrFail();
        $expectedUrl = route('public.bookings.payment', ['bookingCode' => $booking->booking_code]);
        $createRes->assertRedirect($expectedUrl);

        $pageRes = $this->get($expectedUrl);
        $pageRes->assertOk();
        $pageBooking = $pageRes->viewData('page')['props']['booking'];
        $this->assertSame('0812****8888', $pageBooking['customer_phone']);
        $this->assertArrayNotHasKey('customer_ktp_number', $pageBooking);
        $this->assertArrayNotHasKey('payment_proof_url', $pageBooking);

        // 2. Guest mengunggah bukti bayar dengan nomor WA salah -> ditolak; nomor cocok -> tersimpan privat
        $proofFile = UploadedFile::fake()->create('bukti_qris.jpg', 100, 'image/jpeg');
        $this->post(route('public.bookings.payment.proof', $booking->booking_code), [
            'customer_phone' => '089999999999',
            'payment_method' => 'qris',
            'payment_proof' => $proofFile,
        ])->assertSessionHasErrors(['customer_phone']);

        $this->post(route('public.bookings.payment.proof', $booking->booking_code), [
            'customer_phone' => '+62812-7777-8888',
            'payment_method' => 'qris',
            'payment_proof' => $proofFile,
        ])->assertRedirect();

        $booking->refresh();
        $this->assertNotNull($booking->payment_proof_url);
        $this->assertSame('unpaid', $booking->payment_status);
        Storage::disk('local')->assertExists($booking->payment_proof_url);

        // 3. Checkout Midtrans Snap + Webhook SHA-512 DP 50% (idempotent)
        config()->set('payment.gateway', 'midtrans');
        config()->set('payment.midtrans.server_key', 'SB-Mid-server-TESTKEY');
        config()->set('payment.midtrans.is_production', false);

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-123',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-123',
            ], 201),
        ]);

        $this->post(route('public.bookings.payment.checkout', $booking->booking_code), [
            'customer_phone' => '081277778888',
            'payment_plan' => 'dp',
        ])->assertRedirect();

        $booking->refresh();
        $this->assertSame('midtrans', $booking->payment_gateway);
        $this->assertStringStartsWith($booking->booking_code.'-DP-', (string) $booking->payment_reference);
        $this->assertSame('https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-123', $booking->payment_checkout_url);

        $dpGross = (int) round($booking->total_price * 0.5);
        $midtransOrderId = (string) $booking->payment_reference;

        // Signature salah -> 403
        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => $midtransOrderId,
            'status_code' => '200',
            'gross_amount' => (string) $dpGross,
            'transaction_status' => 'settlement',
            'signature_key' => 'invalid-signature',
        ])->assertForbidden();

        // Signature valid -> update paid_amount, status=dp, booking status -> waiting_admin
        $validSig = hash('sha512', $midtransOrderId.'200'.$dpGross.'SB-Mid-server-TESTKEY');
        $midPayload = [
            'order_id' => $midtransOrderId,
            'status_code' => '200',
            'gross_amount' => (string) $dpGross,
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
            'signature_key' => $validSig,
        ];

        $this->postJson('/api/v1/webhooks/midtrans', $midPayload)->assertOk();
        $booking->refresh();
        $this->assertSame($dpGross, $booking->paid_amount);
        $this->assertSame('dp', $booking->payment_status);
        $this->assertSame('waiting_admin', $booking->status);

        // Webhook duplikat untuk referensi yang sama tidak boleh menambah paid_amount dua kali
        $this->postJson('/api/v1/webhooks/midtrans', $midPayload)->assertOk();
        $this->assertSame($dpGross, $booking->fresh()?->paid_amount);

        // 4. Sisa pelunasan melalui Xendit Invoice & Webhook
        config()->set('payment.gateway', 'xendit');
        config()->set('payment.xendit.secret_key', 'xnd_development_secret');
        config()->set('payment.xendit.webhook_token', 'xendit_cb_token_123');

        Http::fake([
            'https://api.xendit.co/v2/invoices' => Http::response([
                'id' => 'inv_xendit_999',
                'invoice_url' => 'https://checkout-staging.xendit.co/web/inv_xendit_999',
            ], 200),
        ]);

        $this->post(route('public.bookings.payment.checkout', $booking->booking_code), [
            'customer_phone' => '081277778888',
            'payment_plan' => 'full',
        ])->assertRedirect();

        $booking->refresh();
        $xenditRef = (string) $booking->payment_reference;
        $remaining = $booking->total_price - $dpGross;

        $this->postJson('/api/v1/webhooks/xendit', [
            'external_id' => $xenditRef,
            'status' => 'PAID',
            'paid_amount' => $remaining,
        ], ['X-CALLBACK-TOKEN' => 'wrong-token'])->assertForbidden();

        $this->postJson('/api/v1/webhooks/xendit', [
            'external_id' => $xenditRef,
            'status' => 'PAID',
            'paid_amount' => $remaining,
        ], ['X-CALLBACK-TOKEN' => 'xendit_cb_token_123'])->assertOk();

        $booking->refresh();
        $this->assertSame('paid', $booking->payment_status);
        $this->assertSame($booking->total_price, $booking->paid_amount);
    }

    public function test_driver_management_dispatch_conflict_prevention_and_commission_recap(): void
    {
        $this->get(route('home'));
        $cars = Car::query()->where('status', 'available')->take(2)->get();
        $carA = $cars[0];
        $carB = $cars[1];

        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'owner']);
        $marketing = User::factory()->create(['role' => 'marketing']);

        // 1. RBAC: Owner & Marketing tidak bisa membuat sopir; Admin bisa create/update/archive/restore
        $this->actingAs($owner)->post(route('drivers.store'), [])->assertForbidden();
        $this->actingAs($marketing)->post(route('drivers.store'), [])->assertForbidden();

        $this->actingAs($admin)->post(route('drivers.store'), [
            'name' => 'Kang Budi Sopir',
            'phone' => '081290001122',
            'license_number' => '900113210088',
            'license_type' => 'SIM A Umum',
            'status' => 'available',
            'daily_commission_rate' => 150000,
            'address' => 'Subang Kota',
        ])->assertRedirect();

        $driver = Driver::query()->where('license_number', '900113210088')->firstOrFail();

        $offDutyDriver = Driver::query()->create([
            'name' => 'Pak Cuti',
            'phone' => '081290009999',
            'license_number' => '880113210099',
            'license_type' => 'SIM A',
            'status' => 'off_duty',
            'daily_commission_rate' => 125000,
        ]);

        // 2. Booking lepas kunci tidak boleh ditugaskan sopir
        $selfDriveBooking = Booking::query()->create([
            'booking_code' => 'ELH-DRV-SELF',
            'user_id' => $admin->id,
            'car_id' => $carA->id,
            'customer_name' => 'Lepas Kunci',
            'customer_phone' => '081233334441',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-11',
            'total_days' => 1,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 400000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        $this->actingAs($admin)->patch(route('bookings.admin.assign-driver', $selfDriveBooking), [
            'driver_id' => $driver->id,
        ])->assertStatus(422);

        // 3. Dua booking dengan sopir pada tanggal bentrok vs turnaround >= 2 jam
        $booking1 = Booking::query()->create([
            'booking_code' => 'ELH-DRV-001',
            'user_id' => $admin->id,
            'car_id' => $carA->id,
            'customer_name' => 'Klien Pertama',
            'customer_phone' => '081233334442',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-15',
            'end_date' => '2026-11-17',
            'pickup_time' => '08:00',
            'return_time' => '10:00',
            'total_days' => 2,
            'with_driver' => true,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 300000,
            'total_price' => 1100000,
            'paid_amount' => 1100000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        $bookingConflict = Booking::query()->create([
            'booking_code' => 'ELH-DRV-002',
            'user_id' => $admin->id,
            'car_id' => $carB->id,
            'customer_name' => 'Klien Bentrok',
            'customer_phone' => '081233334443',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-17',
            'end_date' => '2026-11-18',
            'pickup_time' => '11:00',
            'return_time' => '08:00',
            'total_days' => 1,
            'with_driver' => true,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 150000,
            'total_price' => 550000,
            'paid_amount' => 550000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        $bookingTurnaroundOk = Booking::query()->create([
            'booking_code' => 'ELH-DRV-003',
            'user_id' => $admin->id,
            'car_id' => $carB->id,
            'customer_name' => 'Klien Sore Aman',
            'customer_phone' => '081233334444',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-17',
            'end_date' => '2026-11-19',
            'pickup_time' => '13:00',
            'return_time' => '10:00',
            'total_days' => 2,
            'with_driver' => true,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 300000,
            'total_price' => 1100000,
            'paid_amount' => 1100000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
            'confirmed_by_admin_at' => now(),
        ]);

        // Tolak sopir off_duty
        $this->actingAs($admin)->patch(route('bookings.admin.assign-driver', $booking1), [
            'driver_id' => $offDutyDriver->id,
        ])->assertSessionHasErrors(['driver_id']);

        // Tugaskan ke booking1 -> komisi otomatis = 2 hari * 150.000 = 300.000
        $this->actingAs($admin)->patch(route('bookings.admin.assign-driver', $booking1), [
            'driver_id' => $driver->id,
        ])->assertSessionHasNoErrors()->assertRedirect();

        $booking1->refresh();
        $this->assertSame($driver->id, $booking1->driver_id);
        $this->assertSame(300000, $booking1->driver_commission_amount);

        // Tolak penugasan ke bookingConflict (11:00 vs return 10:00 + 2 jam buffer = 12:00)
        $this->actingAs($admin)->patch(route('bookings.admin.assign-driver', $bookingConflict), [
            'driver_id' => $driver->id,
        ])->assertSessionHasErrors(['driver_id']);

        // Terima penugasan ke bookingTurnaroundOk (13:00 >= 12:00)
        $this->actingAs($admin)->patch(route('bookings.admin.assign-driver', $bookingTurnaroundOk), [
            'driver_id' => $driver->id,
        ])->assertSessionHasNoErrors()->assertRedirect();

        // 4. Transisi ongoing -> completed menyinkronkan status sopir on_duty -> available + pembayaran komisi
        $this->actingAs($admin)->patch(route('bookings.status', $booking1), ['status' => 'ongoing'])->assertRedirect();
        $this->assertSame('on_duty', $driver->fresh()?->status);

        // Tidak boleh arsipkan sopir saat masih ongoing
        $this->actingAs($admin)->delete(route('drivers.destroy', $driver))->assertStatus(422);

        $this->actingAs($admin)->patch(route('bookings.status', $booking1), ['status' => 'completed'])->assertRedirect();
        $this->assertSame('available', $driver->fresh()?->status);

        // Bayar komisi booking1 -> cek halaman rekap /drivers
        $this->actingAs($admin)->patch(route('bookings.admin.driver-commission-paid', $booking1))->assertRedirect();
        $this->assertSame('paid', $booking1->fresh()?->driver_commission_status);

        $recapRes = $this->actingAs($owner)->get(route('drivers.index', ['month' => '11', 'year' => '2026']));
        $recapRes->assertOk();
        $recapStats = $recapRes->viewData('page')['props']['stats'];
        $this->assertSame(600000, $recapStats['total_commission']);
        $this->assertSame(300000, $recapStats['paid_commission']);
        $this->assertSame(300000, $recapStats['pending_commission']);
    }

    public function test_fleet_availability_calendar_renders_gantt_lanes_and_flags_schedule_conflicts(): void
    {
        $this->get(route('home'));
        $car = Car::query()->where('status', 'available')->firstOrFail();

        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'owner']);
        $marketing = User::factory()->create(['role' => 'marketing']);

        // 1. Booking lintas batas bulan (28 Okt -> 4 Nov 2026) => clamped 1..4 Nov, continues_before=true
        Booking::query()->create([
            'booking_code' => 'ELH-CAL-SPAN',
            'car_id' => $car->id,
            'customer_name' => 'Lintas Bulan',
            'customer_phone' => '081244440001',
            'customer_address' => 'Subang',
            'start_date' => '2026-10-28',
            'end_date' => '2026-11-04',
            'pickup_time' => '08:00',
            'return_time' => '08:00',
            'total_days' => 7,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 2800000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
        ]);

        // 2. Dua booking bertabrakan langsung pada 10..12 Nov & 11..13 Nov pada mobil yang sama
        Booking::query()->create([
            'booking_code' => 'ELH-CAL-C1',
            'car_id' => $car->id,
            'customer_name' => 'Bentrok Satu',
            'customer_phone' => '081244440002',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-12',
            'pickup_time' => '08:00',
            'return_time' => '18:00',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 800000,
            'status' => 'confirmed',
            'payment_status' => 'paid',
            'payment_method' => 'transfer_bank',
        ]);

        Booking::query()->create([
            'booking_code' => 'ELH-CAL-C2',
            'car_id' => $car->id,
            'customer_name' => 'Bentrok Dua',
            'customer_phone' => '081244440003',
            'customer_address' => 'Subang',
            'start_date' => '2026-11-11',
            'end_date' => '2026-11-13',
            'pickup_time' => '09:00',
            'return_time' => '09:00',
            'total_days' => 2,
            'with_driver' => false,
            'pickup_location' => 'Pool Subang',
            'return_location' => 'Pool Subang',
            'car_price_per_day' => 400000,
            'driver_fee_total' => 0,
            'total_price' => 800000,
            'status' => 'waiting_admin',
            'payment_status' => 'dp',
            'payment_method' => 'transfer_bank',
        ]);

        foreach ([$admin, $owner, $marketing] as $staff) {
            $res = $this->actingAs($staff)->get(route('schedule.index', ['month' => '2026-11']));
            $res->assertOk();
        }

        $props = $this->actingAs($admin)->get(route('schedule.index', ['month' => '2026-11']))->viewData('page')['props'];
        $this->assertSame('2026-11', $props['month']);
        $this->assertSame(30, $props['daysInMonth']);
        $this->assertSame(1, $props['stats']['conflict_count']);

        $carRow = collect($props['rows'])->firstWhere('car.id', $car->id);
        $this->assertNotNull($carRow);
        $this->assertGreaterThanOrEqual(2, $carRow['lane_count']);

        $spanEvent = collect($carRow['events'])->firstWhere('booking_code', 'ELH-CAL-SPAN');
        $this->assertTrue($spanEvent['continues_before']);
        $this->assertFalse($spanEvent['continues_after']);
        $this->assertSame(1, $spanEvent['clamped_start_day']);
        $this->assertSame(4, $spanEvent['clamped_end_day']);

        $conflictEvent = collect($carRow['events'])->firstWhere('booking_code', 'ELH-CAL-C2');
        $this->assertTrue($conflictEvent['has_conflict']);
        $this->assertSame(1, $conflictEvent['lane']);
    }

    public function test_admin_can_upload_replace_and_reset_car_photo_without_external_hotlinks(): void
    {
        Storage::fake('public');
        $this->get(route('home'));

        // 1. Pastikan seluruh unit hasil seeding menggunakan aset lokal (tanpa hotlink elha.co.id)
        $seededCars = Car::query()->get();
        $this->assertNotEmpty($seededCars);
        foreach ($seededCars as $seededCar) {
            $url = (string) $seededCar->image_url;
            $this->assertStringNotContainsString('elha.co.id/img/listmobil', $url);
            $this->assertStringStartsWith('/images/cars/', $url);
            $this->assertFileExists(public_path(ltrim($url, '/')));
        }

        $admin = User::factory()->create(['role' => 'admin']);

        // 2. Tolak file non-gambar dan path traversal pada image_url
        $this->actingAs($admin)->post(route('fleet.store'), [
            'name' => 'Test File Buruk',
            'brand' => 'Toyota',
            'category' => 'MPV',
            'license_plate' => 'T 8881 BAD',
            'year' => 2025,
            'transmission' => 'Automatic',
            'fuel_type' => 'Bensin',
            'seats' => 7,
            'price_per_day' => 450000,
            'with_driver_price' => 150000,
            'status' => 'available',
            'image_file' => UploadedFile::fake()->create('script.php', 10, 'text/plain'),
            'image_url' => '/images/cars/../../.env',
        ])->assertSessionHasErrors(['image_file', 'image_url']);

        // 3. Admin mengunggah foto armada baru langsung dari perangkat
        $photo1 = UploadedFile::fake()->image('innova-zenix.jpg', 800, 500);
        $this->actingAs($admin)->post(route('fleet.store'), [
            'name' => 'Toyota Innova Zenix',
            'brand' => 'Toyota',
            'category' => 'MPV',
            'license_plate' => 'T 8882 ELH',
            'year' => 2025,
            'transmission' => 'Automatic',
            'fuel_type' => 'Hybrid',
            'seats' => 7,
            'price_per_day' => 750000,
            'with_driver_price' => 150000,
            'status' => 'available',
            'image_file' => $photo1,
        ])->assertSessionHasNoErrors()->assertRedirect();

        $car1 = Car::query()->where('license_plate', 'T 8882 ELH')->firstOrFail();
        $firstUrl = (string) $car1->image_url;
        $this->assertStringStartsWith('/storage/cars/', $firstUrl);
        $firstRelative = substr($firstUrl, strlen('/storage/'));
        Storage::disk('public')->assertExists($firstRelative);

        // Buat unit kedua yang berbagi path foto yang sama ("Salin spesifikasi dari model")
        $car2 = Car::query()->create([
            'name' => 'Toyota Innova Zenix',
            'brand' => 'Toyota',
            'category' => 'MPV',
            'license_plate' => 'T 8883 ELH',
            'year' => 2025,
            'transmission' => 'Automatic',
            'fuel_type' => 'Hybrid',
            'seats' => 7,
            'price_per_day' => 750000,
            'with_driver_price' => 150000,
            'status' => 'available',
            'image_url' => $firstUrl,
        ]);

        // 4. Mengganti foto unit pertama saat foto masih dipakai unit kedua -> foto lama TIDAK boleh terhapus
        $photo2 = UploadedFile::fake()->image('zenix-baru.png', 800, 500);
        $this->actingAs($admin)->post(route('fleet.update', $car1), [
            '_method' => 'put',
            'name' => $car1->name,
            'brand' => $car1->brand,
            'category' => $car1->category,
            'license_plate' => $car1->license_plate,
            'year' => $car1->year,
            'transmission' => $car1->transmission,
            'fuel_type' => $car1->fuel_type,
            'seats' => $car1->seats,
            'price_per_day' => $car1->price_per_day,
            'with_driver_price' => $car1->with_driver_price,
            'status' => $car1->status,
            'image_file' => $photo2,
        ])->assertSessionHasNoErrors()->assertRedirect();

        $car1->refresh();
        $secondUrl = (string) $car1->image_url;
        $this->assertNotSame($firstUrl, $secondUrl);
        $secondRelative = substr($secondUrl, strlen('/storage/'));
        Storage::disk('public')->assertExists($secondRelative);
        Storage::disk('public')->assertExists($firstRelative);

        // 5. Reset foto unit pertama (foto unik, tidak dipakai unit lain) -> file kedua dihapus, kembali ke default lokal
        $car2->update(['image_url' => Car::DEFAULT_IMAGE_URL]);
        $this->actingAs($admin)->post(route('fleet.update', $car1), [
            '_method' => 'put',
            'name' => $car1->name,
            'brand' => $car1->brand,
            'category' => $car1->category,
            'license_plate' => $car1->license_plate,
            'year' => $car1->year,
            'transmission' => $car1->transmission,
            'fuel_type' => $car1->fuel_type,
            'seats' => $car1->seats,
            'price_per_day' => $car1->price_per_day,
            'with_driver_price' => $car1->with_driver_price,
            'status' => $car1->status,
            'remove_image' => true,
        ])->assertSessionHasNoErrors()->assertRedirect();

        $this->assertSame(Car::DEFAULT_IMAGE_URL, $car1->fresh()?->image_url);
        Storage::disk('public')->assertMissing($secondRelative);
    }
}
