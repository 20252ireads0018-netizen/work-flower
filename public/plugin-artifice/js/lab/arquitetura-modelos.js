/* Plantas prontas do laboratório de Arquitetura (cm). */
const base = () => ({ grade: 50, esp: 15, alt: 280, paredes: [], aberturas: [], moveis: [], comodos: [] });

function retangulo(x0, y0, x1, y1) { return [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]; }
function deLinhas(linhas, esp = 15) { return linhas.map(([ax, ay, bx, by]) => ({ a: [ax, ay], b: [bx, by], esp })); }
export const PLANTAS = {
    casa() {
        const p = deLinhas([...retangulo(0, 0, 1000, 800), [500, 0, 500, 800], [0, 400, 500, 400], [500, 450, 1000, 450], [750, 450, 750, 800]]);
        return {
            ...base(), paredes: p,
            aberturas: [{ p: 0, t: .25, tipo: 'janela', larg: 150 }, { p: 0, t: .75, tipo: 'janela', larg: 150 }, { p: 2, t: .2, tipo: 'porta', larg: 90 }, { p: 2, t: .6, tipo: 'janela', larg: 120 },
                { p: 5, t: .5, tipo: 'porta', larg: 80 }, { p: 4, t: .25, tipo: 'porta', larg: 80 }, { p: 4, t: .75, tipo: 'porta', larg: 80 }, { p: 6, t: .4, tipo: 'porta', larg: 70 }, { p: 7, t: .5, tipo: 'porta', larg: 80 }],
            moveis: [{ tipo: 'cama', x: 250, y: 160, rot: 0 }, { tipo: 'armario', x: 380, y: 360, rot: 0 }, { tipo: 'cama', x: 250, y: 640, rot: 180 }, { tipo: 'sofa', x: 750, y: 80, rot: 0 }, { tipo: 'mesa', x: 750, y: 300, rot: 0 },
                { tipo: 'vaso', x: 880, y: 740, rot: 180 }, { tipo: 'chuveiro', x: 940, y: 510, rot: 0 }, { tipo: 'pia', x: 620, y: 760, rot: 180 }, { tipo: 'fogao', x: 540, y: 600, rot: 90 }, { tipo: 'geladeira', x: 545, y: 500, rot: 90 }],
            comodos: [{ nome: 'Quarto 1', x: 250, y: 250 }, { nome: 'Quarto 2', x: 250, y: 550 }, { nome: 'Sala', x: 750, y: 200 }, { nome: 'Cozinha', x: 620, y: 650 }, { nome: 'Banheiro', x: 870, y: 620 }],
        };
    },
    quitinete() {
        const p = deLinhas([...retangulo(0, 0, 600, 500), [400, 300, 400, 500], [400, 300, 600, 300]]);
        return {
            ...base(), paredes: p,
            aberturas: [{ p: 0, t: .5, tipo: 'janela', larg: 150 }, { p: 2, t: .85, tipo: 'porta', larg: 90 }, { p: 5, t: .5, tipo: 'porta', larg: 70 }],
            moveis: [{ tipo: 'cama', x: 110, y: 130, rot: 0 }, { tipo: 'sofa', x: 280, y: 60, rot: 0 }, { tipo: 'pia', x: 200, y: 460, rot: 180 }, { tipo: 'fogao', x: 320, y: 460, rot: 180 }, { tipo: 'vaso', x: 560, y: 450, rot: 270 }, { tipo: 'chuveiro', x: 450, y: 450, rot: 0 }],
            comodos: [{ nome: 'Estar/quarto', x: 250, y: 220 }, { nome: 'Banheiro', x: 500, y: 400 }],
        };
    },
};

export const MODELOS = [
    { id: 'casa-2q', grupo: 'Plantas', nome: 'Casa de 2 quartos (80 m²)', texto: 'Sala, cozinha, banheiro e dois quartos, com portas, janelas e móveis.', dados: PLANTAS.casa },
    { id: 'quitinete', grupo: 'Plantas', nome: 'Quitinete (30 m²)', texto: 'Estar/quarto integrado com cozinha e banheiro.', dados: PLANTAS.quitinete },
];
