<?php

namespace App\Plugins\Agenda;

use RuntimeException;

/** A reserva não pôde ser feita; a mensagem pode ser mostrada a quem tentou. */
class ReservaRecusada extends RuntimeException
{
    public function __construct(string $mensagem, public string $motivo = 'ocupado')
    {
        parent::__construct($mensagem);
    }
}
