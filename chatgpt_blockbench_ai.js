
(function () {
    let aiAction;
    let aiDialog;

    function message(text) {
        Blockbench.showQuickMessage(text);
    }

    function createCube(name, from, to) {
        const cube = new Cube({
            name: name,
            from: from,
            to: to
        }).init();

        cube.addTo();
        return cube;
    }

    function createCharacter() {
        Undo.initEdit({
            elements: [],
            outliner: true
        });

        const parts = [];

        parts.push(createCube(
            'Head', [-2, 16, -2], [2, 20, 2]
        ));

        parts.push(createCube(
            'Body', [-2, 8, -1], [2, 16, 1]
        ));

        parts.push(createCube(
            'Left_Arm', [-4, 8, -1], [-2, 15, 1]
        ));

        parts.push(createCube(
            'Right_Arm', [2, 8, -1], [4, 15, 1]
        ));

        parts.push(createCube(
            'Left_Leg', [-2, 0, -1], [0, 8, 1]
        ));

        parts.push(createCube(
            'Right_Leg', [0, 0, -1], [2, 8, 1]
        ));

        Undo.finishEdit(
            'Create AI Character',
            { elements: parts, outliner: true }
        );

        Canvas.updateView({
            elements: parts,
            element_aspects: { geometry: true },
            selection: true
        });

        message('Personagem criado!');
    }

    function createSingleCube() {
        Undo.initEdit({
            elements: [],
            outliner: true
        });

        const cube = createCube(
            'AI_Cube',
            [-4, 0, -4],
            [4, 8, 4]
        );

        Undo.finishEdit(
            'Create AI Cube',
            { elements: [cube], outliner: true }
        );

        Canvas.updateView({
            elements: [cube],
            element_aspects: { geometry: true },
            selection: true
        });

        message('Cubo criado!');
    }

    function executeCommand(prompt) {
        prompt = String(prompt || '').toLowerCase();

        if (prompt.includes('personagem') ||
            prompt.includes('boneco')) {
            createCharacter();
            return;
        }

        if (prompt.includes('cubo') ||
            prompt.includes('bloco')) {
            createSingleCube();
            return;
        }

        message(
            'Experimente: criar cubo ou criar personagem.'
        );
    }

    function openAI() {
        aiDialog = new Dialog({
            id: 'chatgpt_blockbench_ai',
            title: 'ChatGPT Blockbench AI',
            width: 420,

            form: {
                prompt: {
                    label: 'Digite seu comando',
                    type: 'text',
                    placeholder: 'Criar personagem',
                    value: 'criar cubo'
                }
            },

            buttons: ['Executar', 'Fechar'],

            onConfirm(result) {
                executeCommand(result.prompt);
            }
        });

        aiDialog.show();
    }

    Plugin.register('chatgpt_blockbench_ai', {
        title: 'ChatGPT Blockbench AI',
        author: 'Gustavo Broch Magni',
        description: 'Assistente experimental de modelagem 3D',
        icon: 'smart_toy',
        version: '0.1.0',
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

            message('ChatGPT Blockbench AI ativado!');
        },

        onunload() {
            if (aiAction) aiAction.delete();
            if (aiDialog) aiDialog.delete();
        }
    });
})();
