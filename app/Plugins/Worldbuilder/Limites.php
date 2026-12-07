<?php

namespace App\Plugins\Worldbuilder;

use App\Plugins\Worldbuilder\Models\World;

/**
 * Limites do Worldbuilder dentro do Work Flower. Quem tem o plugin liberado (o plano do Work Flower decide)
 * usa os limites do antigo plano pago "Cartógrafo": até 100 mundos e mapas de até 1000 unidades.
 */
class Limites
{
    public static function de($user): array
    {
        return (array) config('plugin_worldbuilder.limites.pago');
    }

    public static function podeCriarMundo($user): bool
    {
        return World::where('user_id', $user->id)->whereNull('pai_feature_id')->count() < self::de($user)['mundos'];
    }
}
