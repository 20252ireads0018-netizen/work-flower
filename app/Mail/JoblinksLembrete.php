<?php

namespace App\Mail;

use App\Models\Candidatura;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Support\Facades\URL;

/** Remarketing do Joblinks (comando vagas:remarketing): 1º, 2º e 3º e-mail, com o link do WhatsApp e o descadastro. */
class JoblinksLembrete extends Mailable
{
    use Queueable;

    public string $sair;

    public function __construct(public Candidatura $cadastro, public int $numero)
    {
        $this->sair = URL::signedRoute('vagas.sair', ['candidatura' => $cadastro->id]);
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: match ($this->numero) {
            1 => 'Ficou com dúvida sobre o curso de home office?',
            2 => 'Trabalhando em um mês, ou devolvemos o seu dinheiro',
            default => 'Último e-mail sobre o curso Joblinks',
        });
    }

    public function headers(): Headers
    {
        return new Headers(text: ['List-Unsubscribe' => '<' . $this->sair . '>']);
    }

    public function content(): Content
    {
        $texto = 'Oi! Me cadastrei no Joblinks e quero saber mais sobre o curso de home office.';

        return new Content(view: 'emails.joblinks', text: 'emails.joblinks-texto', with: [
            'nome' => trim(strtok((string) $this->cadastro->nome, ' ')),
            'preco' => 'R$ ' . number_format((float) config('vagas.curso_preco'), 2, ',', '.'),
            'total' => collect(config('vagas.empresas'))->flatten()->count(),
            'whatsapp' => 'https://wa.me/' . config('vagas.whatsapp') . '?text=' . rawurlencode($texto),
            'pagina' => config('vagas.url'),
        ]);
    }
}
