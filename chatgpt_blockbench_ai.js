
(function () {
    let aiAction;
    let aiDialog;

    const API_URL =
        'https://blockbench-ai-api.esmeraldabroch.workers.dev/api/chat';

    function message(text) {
        Blockbench.showQuickMessage(String(text));
    }

    function selectedCubes() {
        return Cube.selected.slice();
    }

    function refresh(elements) {
        Canvas.updateView({
            elements: elements || [],
            element_aspects: {
                geometry: true,
                transform: true
            },
            selection: true,
            groups: true
        });
    }

    function validNumber(n) {
        return typeof n === 'number' && Number.isFinite(n);
    }

    function validVector(v) {
        return Array.isArray(v) &&
            v.length === 3 &&
            v.every(validNumber);
    }

    function createCube(action) {
        if (!validVector(action.from) ||
            !validVector(action.to)) {
            throw new Error('Coordenadas inválidas para criar cubo.');
        }

        for (let i = 0; i < 3; i++) {
            if (action.from[i] < -256 ||
                action.to[i] > 256 ||
                action.from[i] >= action.to[i]) {
                throw new Error('Dimensões do cubo inválidas.');
            }
        }

        const cube = new Cube({
            name: String(action.name || 'AI_Cube').slice(0, 60),
            from: action.from,
            to: action.to
        }).init();

        cube.addTo();
        return cube;
    }

    function applyAction(action) {
        if (!action || typeof action.type !== 'string') {
            throw new Error('Ação inválida.');
        }

        if (action.type === 'create_cube') {
            Undo.initEdit({
                elements: [],
                outliner: true
            });

            try {
                const cube = createCube(action);

                Undo.finishEdit('IA: criar cubo', {
                    elements: [cube],
                    outliner: true
                });

                refresh([cube]);
                return 'Cubo criado: ' + cube.name;
            } catch (e) {
                Undo.cancelEdit();
                throw e;
            }
        }

        const selected = selectedCubes();

        if (!selected.length) {
            throw new Error(
                'Selecione cubos antes de pedir essa alteração.'
            );
        }

        Undo.initEdit({
            elements: selected,
            outliner: true
        });

        try {
            if (action.type === 'move_selected') {
                const x = validNumber(action.x) ? action.x : 0;
                const y = validNumber(action.y) ? action.y : 0;
                const z = validNumber(action.z) ? action.z : 0;

                selected.forEach(cube => {
                    cube.from[0] += x;
                    cube.from[1] += y;
                    cube.from[2] += z;

                    cube.to[0] += x;
                    cube.to[1] += y;
                    cube.to[2] += z;
                });
            }

            else if (action.type === 'scale_selected') {
                const factor = action.factor;

                if (!validNumber(factor) ||
                    factor <= 0 || factor > 10) {
                    throw new Error('Escala inválida.');
                }

                selected.forEach(cube => {
                    const center = cube.getCenter();

                    for (let i = 0; i < 3; i++) {
                        cube.from[i] =
                            center[i] +
                            (cube.from[i] - center[i]) * factor;

                        cube.to[i] =
                            center[i] +
                            (cube.to[i] - center[i]) * factor;
                    }
                });
            }

            else if (action.type === 'rotate_selected') {
                const axis = action.axis;
                const degrees = action.degrees;

                if (![0, 1, 2].includes(axis) ||
                    !validNumber(degrees) ||
                    Math.abs(degrees) > 360) {
                    throw new Error('Rotação inválida.');
                }

                selected.forEach(cube => {
                    cube.rotation[axis] += degrees;
                });
            }

            else if (action.type === 'rename_selected') {
                const name = String(action.name || '').slice(0, 60);

                if (!name) throw new Error('Nome vazio.');

                selected.forEach((cube, index) => {
                    cube.name = selected.length > 1
                        ? name + '_' + (index + 1)
                        : name;
                });
            }

            else if (action.type === 'duplicate_selected') {
                const copies = selected.map(cube => cube.duplicate());

                Undo.finishEdit('IA: duplicar cubos', {
                    elements: copies,
                    outliner: true
                });

                refresh(copies);
                return copies.length + ' cubo(s) duplicado(s).';
            }

            else if (action.type === 'delete_selected') {
                selected.forEach(cube => cube.remove());

                Undo.finishEdit('IA: apagar cubos', {
                    elements: selected,
                    outliner: true
                });

                refresh([]);
                return 'Cubos selecionados apagados.';
            }

            else {
                throw new Error(
                    'Operação ainda não permitida: ' + action.type
                );
            }

            refresh(selected);
            Undo.finishEdit('IA: ' + action.type);

            return 'Alteração aplicada: ' + action.type;

        } catch (e) {
            Undo.cancelEdit();
            throw e;
        }
    }

    function parsePlan(text) {
        let cleaned = String(text || '').trim();

        cleaned = cleaned
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/\s*```$/i, '');

        const plan = JSON.parse(cleaned);

        if (!plan || !Array.isArray(plan.actions)) {
            throw new Error('A resposta da IA não contém ações válidas.');
        }

        if (plan.actions.length > 50) {
            throw new Error('A IA enviou ações demais. Limite: 50.');
        }

        return plan;
    }

    async function askAI(prompt, token) {
        if (!token || token.length < 20) {
            message('Informe seu token de acesso.');
            return;
        }

        message('Enviando pedido para a inteligência artificial...');

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-BB-Token': token
                },
                body: JSON.stringify({
                    prompt: prompt
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || 'Erro HTTP ' + response.status
                );
            }

            const plan = parsePlan(data.result);

            if (!plan.actions.length) {
                message(plan.message || 'A IA não criou ações.');
                return;
            }

            const results = [];

            for (const action of plan.actions) {
                results.push(applyAction(action));
            }

            message(
                (plan.message || 'Pedido concluído.') +
                ' | ' + results.length + ' operação(ões).'
            );

        } catch (error) {
            console.error('Blockbench AI:', error);
            message('Erro: ' + error.message);
        }
    }

    function openAI() {
        aiDialog = new Dialog({
            id: 'chatgpt_blockbench_ai',
            title: 'ChatGPT Blockbench AI 0.3.0',
            width: 460,

            form: {
                prompt: {
                    label: 'Descreva o modelo ou alteração',
                    type: 'text',
                    placeholder: 'Criar um dragão com asas azuis',
                    value: ''
                },

                token: {
                    label: 'BLOCKBENCH_ACCESS_TOKEN',
                    type: 'password',
                    placeholder: 'Digite seu token de acesso',
                    value: ''
                }
            },

            buttons: ['Enviar para IA', 'Fechar'],

            onConfirm(result) {
                askAI(result.prompt, result.token);
            }
        });

        aiDialog.show();
    }

    Plugin.register('chatgpt_blockbench_ai', {
        title: 'ChatGPT Blockbench AI',
        author: 'Gustavo Broch Magni',
        description: 'Assistente de modelagem 3D conectado à IA',
        icon: 'smart_toy',
        version: '0.3.0',
        min_version: '4.8.0',
        variant: 'both',

        onload() {
            aiAction = new Action(
                'chatgpt_blockbench_ai_open',
                {
                    name: 'ChatGPT Blockbench AI',
                    icon: 'smart_toy',
                    click: openAI
                }
            );

            MenuBar.addAction(aiAction, 'tools');
            message('Blockbench AI 0.3.0 ativado!');
        },

        onunload() {
            if (aiAction) aiAction.delete();
            if (aiDialog) aiDialog.delete();
        }
    });
})();
