<?php

namespace App\Policies;

use App\Models\Car;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class CarPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isOwner() || $user->isAdmin() || $user->isMarketing();
    }

    public function create(User $user): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang memiliki izin untuk menambah armada mobil.');
    }

    public function update(User $user, Car $car): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang memiliki izin untuk mengedit armada mobil.');
    }

    public function updateStatus(User $user, Car $car): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang memiliki izin untuk mengubah status armada mobil.');
    }

    public function delete(User $user, Car $car): Response
    {
        if ($user->isAdmin()) {
            return Response::allow();
        }

        return Response::deny('Hanya Admin Operasional yang memiliki izin untuk menghapus armada mobil.');
    }
}
