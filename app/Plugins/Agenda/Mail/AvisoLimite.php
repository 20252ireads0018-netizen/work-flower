<?php

namespace App\Plugins\Agenda\Mail;

use App\Plugins\Agenda\Models\Empresa;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class AvisoLimite extends Mailable
{
    public function __construct(public Empresa $empresa, public string $motivo) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Sua agenda online parou de receber reservas');
    }

    public function content(): Content
    {
        return new Content(text: 'plugins.agenda.emails.aviso-limite');
    }
}
