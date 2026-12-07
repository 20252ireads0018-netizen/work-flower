<?php

namespace App\Plugins\Agenda;

class Correio
{
    /** O envio de e-mail só conta como configurado quando o .env aponta para um serviço de verdade. */
    public static function configurado(): bool
    {
        return ! in_array(config('mail.default'), ['log', 'array', null, ''], true);
    }
}
