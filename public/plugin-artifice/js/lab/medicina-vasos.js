/*
 * Trajetos dos vasos (pontos em metros, SEMPRE no sentido do fluxo: artérias saindo do coração, veias voltando).
 * esp: true → os pontos são do lado esquerdo (x > 0) e o lado direito é o espelho.
 * oxi: sangue rico em O₂ (vermelho) ou pobre (azul). coracao: pontos projetados na superfície do coração.
 */

export const CORES_VASO = { oxi: '#d8323f', venoso: '#3a6fd6', capilar: '#9a62c9' };

export const VASOS = {
    'a-aorta-ascendente': { r: 0.0125, oxi: true, c: [[[0.008, 1.282, 0.045], [0.0, 1.31, 0.052], [0.0, 1.345, 0.047], [0.005, 1.372, 0.032]]] },
    'a-arco-aorta': { r: 0.012, oxi: true, c: [[[0.005, 1.372, 0.032], [0.014, 1.383, 0.016], [0.026, 1.38, -0.005], [0.031, 1.366, -0.028], [0.029, 1.345, -0.042]]] },
    'a-aorta-toracica': { r: 0.011, oxi: true, c: [[[0.029, 1.345, -0.042], [0.026, 1.3, -0.048], [0.022, 1.24, -0.046], [0.016, 1.185, -0.04], [0.01, 1.15, -0.035]]] },
    'a-aorta-abdominal': { r: 0.0095, oxi: true, c: [[[0.01, 1.15, -0.035], [0.007, 1.1, -0.022], [0.004, 1.04, -0.014], [0.002, 0.995, -0.016]]] },
    'a-tronco-braquiocefalico': { r: 0.0068, oxi: true, c: [[[0.006, 1.376, 0.03], [-0.005, 1.4, 0.028], [-0.018, 1.42, 0.025]]] },
    'a-carotida-comum': { r: 0.0045, oxi: true, c: [
        [[-0.018, 1.42, 0.025], [-0.026, 1.45, 0.018], [-0.03, 1.5, 0.014]],
        [[0.014, 1.381, 0.018], [0.02, 1.41, 0.02], [0.027, 1.45, 0.018], [0.03, 1.5, 0.014]]] },
    'a-carotida-interna': { r: 0.0035, oxi: true, esp: true, c: [[[0.03, 1.5, 0.014], [0.032, 1.53, 0.005], [0.03, 1.565, 0.0], [0.025, 1.6, 0.005], [0.02, 1.625, 0.01]]] },
    'a-carotida-externa': { r: 0.003, oxi: true, esp: true, c: [
        [[0.03, 1.5, 0.014], [0.036, 1.53, 0.022], [0.05, 1.57, 0.02], [0.062, 1.61, 0.012], [0.07, 1.66, 0.0]],
        [[0.036, 1.527, 0.022], [0.045, 1.535, 0.05], [0.04, 1.56, 0.075], [0.028, 1.6, 0.085]]] },
    'a-subclavia': { r: 0.0045, oxi: true, c: [
        [[-0.018, 1.42, 0.025], [-0.04, 1.435, 0.015], [-0.07, 1.445, 0.0], [-0.11, 1.435, -0.005]],
        [[0.024, 1.383, -0.006], [0.032, 1.415, 0.002], [0.05, 1.44, 0.004], [0.08, 1.445, 0.0], [0.11, 1.435, -0.005]]] },
    'a-axilar': { r: 0.004, oxi: true, esp: true, c: [[[0.11, 1.435, -0.005], [0.14, 1.42, -0.01], [0.17, 1.39, -0.01], [0.19, 1.35, -0.005]]] },
    'a-braquial': { r: 0.0035, oxi: true, esp: true, c: [[[0.19, 1.35, -0.005], [0.198, 1.28, 0.003], [0.212, 1.2, 0.008], [0.232, 1.115, 0.015]]] },
    'a-radial': { r: 0.0025, oxi: true, esp: true, c: [[[0.232, 1.115, 0.015], [0.245, 1.05, 0.022], [0.258, 0.95, 0.025], [0.27, 0.86, 0.022], [0.282, 0.835, 0.016], [0.284, 0.8, 0.01], [0.27, 0.785, 0.012]]] },
    'a-ulnar': { r: 0.0025, oxi: true, esp: true, c: [[[0.232, 1.115, 0.015], [0.235, 1.05, 0.018], [0.24, 0.95, 0.02], [0.245, 0.86, 0.022], [0.248, 0.83, 0.025], [0.256, 0.79, 0.026], [0.27, 0.783, 0.026], [0.283, 0.795, 0.022]]] },
    'a-tronco-celiaco': { r: 0.0038, oxi: true, c: [
        [[0.009, 1.125, -0.024], [0.008, 1.12, -0.005], [0.01, 1.115, 0.006]],
        [[0.01, 1.115, 0.006], [0.05, 1.1, -0.01], [0.09, 1.09, -0.035], [0.105, 1.1, -0.045]],
        [[0.01, 1.115, 0.006], [-0.015, 1.105, 0.012], [-0.035, 1.095, 0.02]],
        [[0.01, 1.115, 0.006], [0.03, 1.13, 0.01], [0.045, 1.135, 0.012]]] },
    'a-mesenterica-superior': { r: 0.0038, oxi: true, c: [[[0.006, 1.1, -0.018], [0.006, 1.085, 0.0], [0.004, 1.045, 0.012], [0.0, 1.0, 0.03], [-0.015, 0.97, 0.045], [-0.045, 0.94, 0.05]]] },
    'a-renal': { r: 0.003, oxi: true, c: [
        [[0.007, 1.06, -0.024], [0.025, 1.055, -0.035], [0.045, 1.04, -0.05]],
        [[0.004, 1.06, -0.024], [-0.015, 1.05, -0.035], [-0.03, 1.035, -0.045], [-0.046, 1.025, -0.05]]] },
    'a-iliaca-comum': { r: 0.0055, oxi: true, esp: true, c: [[[0.002, 0.995, -0.016], [0.022, 0.975, -0.018], [0.04, 0.955, -0.022]]] },
    'a-iliaca-interna': { r: 0.0035, oxi: true, esp: true, c: [[[0.04, 0.955, -0.022], [0.045, 0.935, -0.04], [0.04, 0.91, -0.055], [0.035, 0.895, -0.06]]] },
    'a-iliaca-externa': { r: 0.0045, oxi: true, esp: true, c: [[[0.04, 0.955, -0.022], [0.058, 0.935, -0.005], [0.072, 0.912, 0.02], [0.082, 0.895, 0.04]]] },
    'a-femoral': { r: 0.0042, oxi: true, esp: true, c: [[[0.082, 0.895, 0.04], [0.086, 0.85, 0.048], [0.088, 0.75, 0.04], [0.09, 0.65, 0.02], [0.092, 0.58, -0.005]]] },
    'a-poplitea': { r: 0.0038, oxi: true, esp: true, c: [[[0.092, 0.58, -0.005], [0.1, 0.52, -0.03], [0.104, 0.47, -0.032], [0.105, 0.43, -0.028]]] },
    'a-tibial-anterior': { r: 0.0025, oxi: true, esp: true, c: [[[0.105, 0.43, -0.028], [0.115, 0.425, -0.005], [0.118, 0.4, 0.012], [0.115, 0.25, 0.015], [0.11, 0.1, 0.02], [0.105, 0.058, 0.04], [0.1, 0.042, 0.09]]] },
    'a-tibial-posterior': { r: 0.0025, oxi: true, esp: true, c: [[[0.105, 0.43, -0.028], [0.102, 0.38, -0.032], [0.098, 0.25, -0.03], [0.092, 0.12, -0.025], [0.088, 0.075, -0.025], [0.092, 0.03, -0.005], [0.1, 0.015, 0.04]]] },
    'a-coronaria-direita': { r: 0.0021, oxi: true, coracao: true, c: [[[0.003, 1.282, 0.058], [-0.02, 1.262, 0.07], [-0.04, 1.245, 0.07], [-0.055, 1.225, 0.05], [-0.05, 1.21, 0.02], [-0.03, 1.2, 0.0], [-0.005, 1.19, 0.0], [0.02, 1.18, 0.02], [0.04, 1.18, 0.04]]] },
    'a-coronaria-esquerda': { r: 0.0024, oxi: true, coracao: true, c: [[[0.016, 1.284, 0.05], [0.022, 1.283, 0.058], [0.028, 1.281, 0.062]]] },
    'a-interventricular-anterior': { r: 0.0019, oxi: true, coracao: true, c: [[[0.028, 1.281, 0.062], [0.03, 1.26, 0.085], [0.045, 1.235, 0.095], [0.06, 1.21, 0.095], [0.072, 1.192, 0.09]]] },
    'a-circunflexa': { r: 0.0019, oxi: true, coracao: true, c: [[[0.028, 1.281, 0.062], [0.045, 1.275, 0.05], [0.06, 1.26, 0.03], [0.062, 1.245, 0.005], [0.048, 1.235, -0.01], [0.03, 1.225, -0.015]]] },
    'a-tronco-pulmonar': { r: 0.012, oxi: false, c: [[[0.008, 1.288, 0.072], [0.02, 1.31, 0.075], [0.028, 1.33, 0.06], [0.028, 1.343, 0.04]]] },
    'a-pulmonares': { r: 0.0075, oxi: false, c: [
        [[0.028, 1.343, 0.04], [0.01, 1.346, 0.02], [-0.02, 1.34, 0.005], [-0.05, 1.325, 0.0], [-0.07, 1.31, 0.0], [-0.085, 1.26, 0.0]],
        [[-0.05, 1.325, 0.0], [-0.065, 1.35, 0.005], [-0.075, 1.375, 0.005]],
        [[0.028, 1.343, 0.04], [0.045, 1.346, 0.02], [0.06, 1.33, 0.0], [0.075, 1.31, -0.005], [0.09, 1.25, -0.01]],
        [[0.06, 1.33, 0.0], [0.072, 1.355, 0.0], [0.08, 1.375, 0.0]]] },
    'v-pulmonares': { r: 0.006, oxi: true, c: [
        [[-0.08, 1.35, 0.02], [-0.05, 1.31, 0.02], [-0.02, 1.29, 0.01], [0.002, 1.285, 0.0]],
        [[-0.085, 1.24, -0.01], [-0.05, 1.26, -0.012], [-0.02, 1.27, -0.01], [0.002, 1.276, -0.006]],
        [[0.085, 1.35, 0.015], [0.06, 1.31, 0.015], [0.035, 1.29, 0.005]],
        [[0.085, 1.24, -0.015], [0.06, 1.26, -0.015], [0.035, 1.272, -0.01]]] },
    'v-cava-superior': { r: 0.0095, oxi: false, c: [[[-0.022, 1.378, 0.04], [-0.026, 1.34, 0.042], [-0.028, 1.31, 0.042], [-0.03, 1.283, 0.043]]] },
    'v-cava-inferior': { r: 0.0115, oxi: false, c: [[[-0.012, 0.982, -0.024], [-0.015, 1.02, -0.02], [-0.018, 1.07, -0.02], [-0.022, 1.12, -0.02], [-0.026, 1.16, -0.01], [-0.03, 1.2, 0.01], [-0.03, 1.245, 0.036]]] },
    'v-braquiocefalica': { r: 0.007, oxi: false, c: [
        [[0.034, 1.42, 0.02], [0.015, 1.405, 0.042], [-0.005, 1.39, 0.046], [-0.022, 1.378, 0.04]],
        [[-0.034, 1.42, 0.02], [-0.029, 1.4, 0.032], [-0.022, 1.378, 0.04]]] },
    'v-jugular-interna': { r: 0.0058, oxi: false, esp: true, c: [[[0.036, 1.57, -0.01], [0.042, 1.53, 0.004], [0.043, 1.49, 0.014], [0.039, 1.45, 0.019], [0.034, 1.42, 0.02]]] },
    'v-jugular-externa': { r: 0.0028, oxi: false, esp: true, c: [[[0.062, 1.6, -0.006], [0.062, 1.55, -0.008], [0.057, 1.5, 0.0], [0.055, 1.45, 0.008], [0.066, 1.428, 0.008]]] },
    'v-subclavia': { r: 0.005, oxi: false, esp: true, c: [[[0.11, 1.428, 0.006], [0.08, 1.432, 0.012], [0.05, 1.425, 0.018], [0.034, 1.42, 0.02]]] },
    'v-axilar': { r: 0.0045, oxi: false, esp: true, c: [[[0.188, 1.34, 0.004], [0.165, 1.385, 0.0], [0.135, 1.418, 0.003], [0.11, 1.428, 0.006]]] },
    'v-cefalica': { r: 0.0024, oxi: false, esp: true, c: [[[0.274, 0.845, 0.0], [0.27, 0.95, 0.018], [0.26, 1.05, 0.024], [0.25, 1.12, 0.022], [0.24, 1.22, 0.018], [0.228, 1.32, 0.022], [0.19, 1.405, 0.035], [0.15, 1.428, 0.02], [0.12, 1.43, 0.008]]] },
    'v-basilica': { r: 0.0024, oxi: false, esp: true, c: [[[0.248, 0.845, 0.0], [0.237, 0.95, 0.004], [0.224, 1.05, 0.008], [0.214, 1.12, 0.012], [0.2, 1.2, 0.006], [0.19, 1.27, 0.0], [0.188, 1.34, 0.004]]] },
    'v-hepaticas': { r: 0.0045, oxi: false, c: [
        [[-0.085, 1.13, 0.02], [-0.055, 1.15, 0.0], [-0.027, 1.162, -0.01]],
        [[0.0, 1.13, 0.03], [-0.015, 1.152, 0.005], [-0.027, 1.162, -0.01]]] },
    'v-renal': { r: 0.004, oxi: false, c: [
        [[0.048, 1.035, -0.05], [0.03, 1.04, -0.03], [0.01, 1.045, 0.0], [-0.016, 1.045, -0.018]],
        [[-0.048, 1.02, -0.05], [-0.03, 1.025, -0.035], [-0.017, 1.03, -0.022]]] },
    'v-porta': { r: 0.006, oxi: false, c: [
        [[0.1, 1.08, -0.04], [0.07, 1.06, -0.01], [0.03, 1.04, 0.012], [-0.005, 1.025, 0.026]],
        [[-0.06, 0.94, 0.05], [-0.035, 0.97, 0.05], [-0.018, 1.0, 0.04], [-0.005, 1.025, 0.026]],
        [[-0.005, 1.025, 0.026], [-0.02, 1.05, 0.026], [-0.035, 1.075, 0.026], [-0.048, 1.092, 0.028]]] },
    'v-iliaca': { r: 0.006, oxi: false, c: [
        [[0.08, 0.893, 0.032], [0.065, 0.915, 0.005], [0.045, 0.94, -0.025], [0.025, 0.962, -0.034], [-0.012, 0.982, -0.024]],
        [[-0.08, 0.893, 0.032], [-0.065, 0.915, 0.005], [-0.045, 0.94, -0.025], [-0.03, 0.962, -0.03], [-0.012, 0.982, -0.024]]] },
    'v-femoral': { r: 0.005, oxi: false, esp: true, c: [[[0.092, 0.585, 0.003], [0.087, 0.65, 0.022], [0.077, 0.75, 0.033], [0.074, 0.85, 0.042], [0.08, 0.893, 0.032]]] },
    'v-poplitea': { r: 0.0042, oxi: false, esp: true, c: [[[0.112, 0.43, -0.036], [0.11, 0.47, -0.042], [0.104, 0.53, -0.036], [0.096, 0.565, -0.016], [0.092, 0.585, 0.003]]] },
    'v-safena-magna': { r: 0.0028, oxi: false, esp: true, c: [[[0.095, 0.03, 0.085], [0.086, 0.065, 0.03], [0.083, 0.09, 0.01], [0.072, 0.2, 0.0], [0.063, 0.35, -0.01], [0.058, 0.48, -0.022], [0.052, 0.6, -0.005], [0.048, 0.72, 0.02], [0.06, 0.82, 0.045], [0.074, 0.853, 0.043]]] },
    'v-cardiacas': { r: 0.0019, oxi: false, coracao: true, c: [[[0.07, 1.195, 0.092], [0.045, 1.24, 0.097], [0.032, 1.265, 0.088], [0.055, 1.268, 0.04], [0.055, 1.25, 0.0], [0.03, 1.24, -0.015], [0.0, 1.24, -0.005], [-0.022, 1.248, 0.012]]] },
};

/* redes capilares simplificadas: [centro, tamanho] */
export const CAPILARES = {
    'capilares-sistemicos': [
        [[0.27, 0.74, 0.02], 0.022], [[-0.27, 0.74, 0.02], 0.022],
        [[0.11, 0.025, 0.13], 0.022], [[-0.11, 0.025, 0.13], 0.022],
        [[0.0, 1.69, 0.03], 0.03], [[0.0, 0.955, 0.06], 0.03],
        [[0.068, 1.035, -0.07], 0.016], [[-0.068, 1.02, -0.07], 0.016],
        [[0.1, 0.7, 0.03], 0.025], [[-0.1, 0.7, 0.03], 0.025],
    ],
    'capilares-pulmonares': [
        [[-0.09, 1.34, 0.02], 0.025], [[-0.095, 1.24, 0.0], 0.028],
        [[0.095, 1.34, 0.015], 0.025], [[0.1, 1.24, -0.005], 0.028],
    ],
};

/* "Seguir o trajeto do sangue": passos com as estruturas destacadas e uma explicação curta. */
export const TRAJETOS = {
    sistemica: {
        nome: 'Grande circulação (sistêmica)',
        passos: [
            { ids: ['v-pulmonares', 'atrio-esquerdo'], texto: 'O sangue rico em O₂ chega dos pulmões ao átrio esquerdo pelas quatro veias pulmonares.' },
            { ids: ['valva-mitral'], texto: 'Na diástole, a valva mitral se abre e o sangue passa ao ventrículo esquerdo.' },
            { ids: ['ventriculo-esquerdo'], texto: 'Na sístole, o ventrículo esquerdo contrai com força (cerca de 120 mmHg) e a mitral se fecha (1ª bulha).' },
            { ids: ['valva-aortica', 'a-aorta-ascendente', 'a-coronaria-direita', 'a-coronaria-esquerda', 'a-interventricular-anterior', 'a-circunflexa'], texto: 'A valva aórtica se abre: o sangue sobe pela aorta ascendente. Logo na raiz saem as coronárias, que nutrem o próprio coração.' },
            { ids: ['a-arco-aorta', 'a-tronco-braquiocefalico', 'a-carotida-comum', 'a-carotida-interna', 'a-carotida-externa', 'a-subclavia', 'a-axilar', 'a-braquial', 'a-radial', 'a-ulnar'], texto: 'Do arco da aorta saem os ramos para a cabeça (carótidas) e para os braços (subclávias → axilar → braquial → radial e ulnar).' },
            { ids: ['a-aorta-toracica', 'a-aorta-abdominal', 'a-tronco-celiaco', 'a-mesenterica-superior', 'a-renal'], texto: 'A aorta desce pelo tórax e abdome, irrigando vísceras: tronco celíaco, mesentérica superior e renais.' },
            { ids: ['a-iliaca-comum', 'a-iliaca-interna', 'a-iliaca-externa', 'a-femoral', 'a-poplitea', 'a-tibial-anterior', 'a-tibial-posterior'], texto: 'Em L4 a aorta se divide nas ilíacas; a externa vira femoral, poplítea e tibiais até o pé.' },
            { ids: ['capilares-sistemicos'], texto: 'Nos capilares dos tecidos o sangue entrega O₂ e nutrientes e recolhe CO₂: agora ele é venoso (azul).' },
            { ids: ['v-safena-magna', 'v-poplitea', 'v-femoral', 'v-iliaca', 'v-renal', 'v-hepaticas', 'v-porta', 'v-cava-inferior'], texto: 'Das pernas e do abdome o sangue volta pelas veias (com válvulas e a bomba da panturrilha) até a veia cava inferior. O sangue dos intestinos passa antes pelo fígado (veia porta).' },
            { ids: ['v-cefalica', 'v-basilica', 'v-axilar', 'v-subclavia', 'v-jugular-interna', 'v-jugular-externa', 'v-braquiocefalica', 'v-cava-superior', 'v-cardiacas'], texto: 'Da cabeça e dos braços o sangue desce pelas jugulares e subclávias, forma as braquiocefálicas e a veia cava superior.' },
            { ids: ['atrio-direito'], texto: 'As duas cavas (e o seio coronário) entregam o sangue venoso no átrio direito. Daí começa a pequena circulação.' },
        ],
    },
    pulmonar: {
        nome: 'Pequena circulação (pulmonar)',
        passos: [
            { ids: ['v-cava-superior', 'v-cava-inferior', 'atrio-direito'], texto: 'O sangue pobre em O₂ chega ao átrio direito pelas veias cavas.' },
            { ids: ['valva-tricuspide'], texto: 'A valva tricúspide se abre na diástole e o sangue enche o ventrículo direito.' },
            { ids: ['ventriculo-direito'], texto: 'O ventrículo direito contrai com pressão baixa (cerca de 25 mmHg), suficiente para os pulmões.' },
            { ids: ['valva-pulmonar', 'a-tronco-pulmonar'], texto: 'A valva pulmonar se abre e o sangue sobe pelo tronco pulmonar.' },
            { ids: ['a-pulmonares'], texto: 'As artérias pulmonares direita e esquerda levam o sangue venoso (por isso são azuis) a cada pulmão.' },
            { ids: ['capilares-pulmonares', 'pulmao-d', 'pulmao-e'], texto: 'Nos capilares em volta dos alvéolos acontece a hematose: sai CO₂, entra O₂. O sangue fica arterial (vermelho).' },
            { ids: ['v-pulmonares'], texto: 'As quatro veias pulmonares trazem o sangue oxigenado (por isso são vermelhas) de volta ao coração.' },
            { ids: ['atrio-esquerdo'], texto: 'O sangue chega ao átrio esquerdo e segue para a grande circulação.' },
        ],
    },
};
TRAJETOS.completo = {
    nome: 'Ciclo completo',
    passos: [...TRAJETOS.pulmonar.passos, ...TRAJETOS.sistemica.passos.slice(1)],
};
