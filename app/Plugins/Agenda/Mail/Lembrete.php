<?php

namespace App\Plugins\Agenda\Mail;

use App\Plugins\Agenda\Models\Agendamento;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class Lembrete extends Mailable
{
    public function __construct(public Agendamento $a) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Lembrete: seu horário em ' . $this->a->empresa->nome);
    }

    public function content(): Content
    {
        return new Content(text: 'plugins.agenda.emails.lembrete');
    }
}
