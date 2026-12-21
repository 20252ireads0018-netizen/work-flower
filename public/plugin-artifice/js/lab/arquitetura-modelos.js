/* Plantas prontas do laboratório de Arquitetura (cm). */
const base = () => ({ grade: 50, esp: 15, alt: 280, paredes: [], aberturas: [], moveis: [], comodos: [] });

function retangulo(x0, y0, x1, y1) { return [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]; }
function deLinhas(linhas, esp = 15) { return linhas.map(([ax, ay, bx, by]) => ({ a: [ax, ay], b: [bx, by], esp })); }
export const PLANTAS = {
    casa() {
        const p = deLinhas([...retangulo(0, 0, 1000, 800), [500, 0, 500, 800], [0, 400, 500, 400], [500, 450, 1000, 450], [750, 450, 750, 800]]);
        return {
            ...base(), paredes: p,
            aberturas: [{ p: 0, t: .25, tipo: 'janela', larg: 150 }, { p: 0, t: .75, tipo: 'janela', larg: 150 }, { p: 1, t: .3, tipo: 'porta', larg: 90 },
                { p: 2, t: .15, tipo: 'janela', larg: 60, base: 150 }, { p: 2, t: .35, tipo: 'janela', larg: 120 }, { p: 3, t: .25, tipo: 'janela', larg: 120 },
                { p: 4, t: .25, tipo: 'porta', larg: 80 }, { p: 4, t: .75, tipo: 'porta', larg: 80 }, { p: 6, t: .25, tipo: 'porta', larg: 90 }, { p: 7, t: .4, tipo: 'porta', larg: 70 }],
            moveis: [{ tipo: 'cama', x: 250, y: 130, rot: 0 }, { tipo: 'armario', x: 110, y: 355, rot: 0 }, { tipo: 'cama', x: 250, y: 670, rot: 180 }, { tipo: 'armario', x: 110, y: 445, rot: 180 },
                { tipo: 'sofa', x: 750, y: 60, rot: 0 }, { tipo: 'tv', x: 750, y: 410, rot: 180 }, { tipo: 'mesa', x: 640, y: 250, rot: 90 },
                { tipo: 'vaso', x: 950, y: 755, rot: 180 }, { tipo: 'chuveiro', x: 945, y: 505, rot: 0 }, { tipo: 'pia', x: 625, y: 760, rot: 180 }, { tipo: 'fogao', x: 540, y: 620, rot: 90 }, { tipo: 'geladeira', x: 545, y: 505, rot: 90 }],
            comodos: [{ nome: 'Quarto 1', x: 300, y: 300, cor: '#d6c4a8' }, { nome: 'Quarto 2', x: 300, y: 520, cor: '#d6c4a8' }, { nome: 'Sala', x: 870, y: 250, cor: '#c08a5b' }, { nome: 'Cozinha', x: 625, y: 560, cor: '#e6e7eb' }, { nome: 'Banheiro', x: 860, y: 640, cor: '#8fb3ff' }],
        };
    },
    quitinete() {
        const p = deLinhas([...retangulo(0, 0, 600, 500), [400, 300, 400, 500], [400, 300, 600, 300]]);
        return {
            ...base(), paredes: p,
            aberturas: [{ p: 0, t: .5, tipo: 'janela', larg: 150 }, { p: 2, t: .85, tipo: 'porta', larg: 90 }, { p: 5, t: .5, tipo: 'porta', larg: 70 }],
            moveis: [{ tipo: 'cama', x: 110, y: 130, rot: 0 }, { tipo: 'sofa', x: 280, y: 60, rot: 0 }, { tipo: 'pia', x: 200, y: 460, rot: 180 }, { tipo: 'fogao', x: 320, y: 460, rot: 180 }, { tipo: 'vaso', x: 560, y: 450, rot: 270 }, { tipo: 'chuveiro', x: 455, y: 450, rot: 0 }],
            comodos: [{ nome: 'Estar/quarto', x: 250, y: 220 }, { nome: 'Banheiro', x: 500, y: 400 }],
        };
    },
};

export const MODELOS = [
    { id: 'casa-2q', grupo: 'Plantas', nome: 'Casa de 2 quartos (80 m²)', texto: 'Sala, cozinha, banheiro e dois quartos, com portas, janelas e móveis.', dados: PLANTAS.casa },
    { id: 'quitinete', grupo: 'Plantas', nome: 'Quitinete (30 m²)', texto: 'Estar/quarto integrado com cozinha e banheiro.', dados: PLANTAS.quitinete },
];
