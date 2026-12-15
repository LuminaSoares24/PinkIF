const express = require('express');
const { engine } = require('express-handlebars');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');

const sequelize = require('./config/database');
const { Usuario, Espaco, Reserva } = require('./models');

const app = express();
const PORTA = 3000;

// Configuração do Handlebars
app.engine('handlebars', engine({
    defaultLayout: 'main',
    layoutsDir: './views/layouts',
    helpers: {
        eq: (a, b) => a === b
    }
}));

app.set('view engine', 'handlebars');
app.set('views', './views');

// Middlewares
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
    secret: 'chave-do-projeto-escolar',
    resave: false,
    saveUninitialized: false
}));

// Disponibiliza os dados do usuário nas páginas
app.use((req, res, next) => {
    res.locals.usuario = req.session.usuario;
    res.locals.ehAdmin =
        req.session.usuario &&
        req.session.usuario.tipo === 'admin';

    next();
});

// Verifica se o usuário está logado
function verificarLogin(req, res, next) {
    if (!req.session.usuario) {
        return res.redirect('/login');
    }

    next();
}

// Verifica se o usuário é administrador
function verificarAdmin(req, res, next) {
    if (
        !req.session.usuario ||
        req.session.usuario.tipo !== 'admin'
    ) {
        return res.redirect('/inicio');
    }

    next();
}

// Página inicial redireciona para login
app.get('/', (req, res) => {
    res.redirect('/login');
});

// Página de login
app.get('/login', (req, res) => {
    res.render('login', {
        title: 'Login',
        erro: null
    });
});

// Realizar login
app.post('/login', async (req, res) => {
    try {
        const { email, senha } = req.body;

        const usuario = await Usuario.findOne({
            where: { email }
        });

        if (!usuario) {
            return res.render('login', {
                title: 'Login',
                erro: 'Email ou senha incorretos.'
            });
        }

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.senha
        );

        if (!senhaCorreta) {
            return res.render('login', {
                title: 'Login',
                erro: 'Email ou senha incorretos.'
            });
        }

        req.session.usuario = {
            id: usuario.id,
            nome: usuario.nome,
            tipo: usuario.tipo
        };

        res.redirect('/inicio');

    } catch (erro) {
        console.error(erro);
        res.status(500).send('Erro ao realizar login.');
    }
});

// Página de cadastro de aluno
app.get('/cadastro', (req, res) => {
    res.render('cadastro', {
        title: 'Cadastro',
        erro: null
    });
});

// Cadastrar aluno
app.post('/cadastro', async (req, res) => {
    try {
        const { nome, email, senha } = req.body;

        if (!nome || !email || !senha || senha.length < 6) {
            return res.render('cadastro', {
                title: 'Cadastro',
                erro: 'Preencha os campos e use uma senha com pelo menos 6 caracteres.'
            });
        }

        const existente = await Usuario.findOne({
            where: { email }
        });

        if (existente) {
            return res.render('cadastro', {
                title: 'Cadastro',
                erro: 'Este email já está cadastrado.'
            });
        }

        const senhaProtegida = await bcrypt.hash(senha, 10);

        await Usuario.create({
            nome,
            email,
            senha: senhaProtegida,
            tipo: 'aluno'
        });

        res.redirect('/login');

    } catch (erro) {
        console.error(erro);
        res.status(500).send('Erro ao cadastrar aluno.');
    }
});

// Sair do sistema
app.post('/sair', verificarLogin, (req, res) => {
    req.session.destroy(() => {
        res.redirect('/login');
    });
});

// Página inicial do sistema
app.get('/inicio', verificarLogin, async (req, res) => {
    try {
        const espacos = await Espaco.findAll({
            order: [['nome', 'ASC']]
        });

        let reservas = [];

        if (req.session.usuario.tipo === 'aluno') {
            reservas = await Reserva.findAll({
                where: {
                    UsuarioId: req.session.usuario.id
                },
                include: [Espaco],
                order: [['createdAt', 'DESC']]
            });
        }

        res.render('inicio', {
            title: 'Início',
            espacos,
            reservas
        });

    } catch (erro) {
        console.error(erro);
        res.status(500).send('Erro ao carregar a página inicial.');
    }
});

// Página para cadastrar espaço
app.get(
    '/espacos/cadastrar',
    verificarAdmin,
    (req, res) => {
        res.render('cadastrarEspaco', {
            title: 'Cadastrar espaço'
        });
    }
);

// Cadastrar espaço
app.post(
    '/espacos/cadastrar',
    verificarAdmin,
    async (req, res) => {
        try {
            const {
                nome,
                tipo,
                capacidade,
                descricao
            } = req.body;

            await Espaco.create({
                nome,
                tipo,
                capacidade,
                descricao
            });

            res.redirect('/inicio');

        } catch (erro) {
            console.error(erro);
            res.status(500).send('Erro ao cadastrar espaço.');
        }
    }
);

// Página para editar espaço
app.get(
    '/espacos/editar/:id',
    verificarAdmin,
    async (req, res) => {
        try {
            const espaco = await Espaco.findByPk(req.params.id);

            if (!espaco) {
                return res.status(404).send('Espaço não encontrado.');
            }

            res.render('editarEspaco', {
                title: 'Editar espaço',
                espaco
            });

        } catch (erro) {
            console.error(erro);
            res.status(500).send('Erro ao carregar espaço.');
        }
    }
);

// Editar espaço
app.post(
    '/espacos/editar/:id',
    verificarAdmin,
    async (req, res) => {
        try {
            const espaco = await Espaco.findByPk(req.params.id);

            if (!espaco) {
                return res.status(404).send('Espaço não encontrado.');
            }

            const {
                nome,
                tipo,
                capacidade,
                descricao
            } = req.body;

            await espaco.update({
                nome,
                tipo,
                capacidade,
                descricao
            });

            res.redirect('/inicio');

        } catch (erro) {
            console.error(erro);
            res.status(500).send('Erro ao editar espaço.');
        }
    }
);

// Excluir espaço
app.post(
    '/espacos/excluir/:id',
    verificarAdmin,
    async (req, res) => {
        try {
            const espaco = await Espaco.findByPk(req.params.id);

            if (!espaco) {
                return res.status(404).send('Espaço não encontrado.');
            }

            await Reserva.destroy({
                where: {
                    EspacoId: espaco.id
                }
            });

            await espaco.destroy();

            res.redirect('/inicio');

        } catch (erro) {
            console.error(erro);
            res.status(500).send('Erro ao excluir espaço.');
        }
    }
);

// Solicitar reserva
app.post(
    '/reservas/cadastrar',
    verificarLogin,
    async (req, res) => {
        try {
            if (req.session.usuario.tipo !== 'aluno') {
                return res.redirect('/inicio');
            }

            const { espacoId, data, horario } = req.body;

            if (!espacoId || !data || !horario) {
                return res.status(400).send('Preencha todos os campos.');
            }

            const hoje = new Date();
            const ano = hoje.getFullYear();
            const mes = String(hoje.getMonth() + 1).padStart(2, '0');
            const dia = String(hoje.getDate()).padStart(2, '0');
            const dataAtual = `${ano}-${mes}-${dia}`;

            if (data < dataAtual) {
                return res.status(400).send('Não é possível reservar uma data passada.');
            }

            const espaco = await Espaco.findByPk(espacoId);

            if (!espaco) {
                return res.status(404).send('Espaço não encontrado.');
            }

            const conflito = await Reserva.findOne({
                where: {
                    EspacoId: espacoId,
                    data,
                    horario,
                    status: {
                        [Op.ne]: 'Rejeitada'
                    }
                }
            });

            if (conflito) {
                return res.status(400).send(
                    'Já existe uma solicitação para esse espaço, data e horário.'
                );
            }

            await Reserva.create({
                data,
                horario,
                status: 'Pendente',
                UsuarioId: req.session.usuario.id,
                EspacoId: espacoId
            });

            res.redirect('/inicio');

        } catch (erro) {
            console.error(erro);
            res.status(500).send('Erro ao solicitar reserva.');
        }
    }
);

// Página de solicitações (somente administrador)
app.get(
    '/reservas',
    verificarAdmin,
    async (req, res) => {
        try {
            const reservas = await Reserva.findAll({
                include: [Usuario, Espaco],
                order: [['createdAt', 'DESC']]
            });

            res.render('reservas', {
                title: 'Solicitações',
                reservas
            });

        } catch (erro) {
            console.error(erro);
            res.status(500).send('Erro ao carregar reservas.');
        }
    }
);

// Aprovar ou rejeitar reserva
app.post(
    '/reservas/status/:id',
    verificarAdmin,
    async (req, res) => {
        try {
            const { status } = req.body;

            if (!['Aprovada', 'Rejeitada'].includes(status)) {
                return res.status(400).send('Status inválido.');
            }

            const reserva = await Reserva.findByPk(req.params.id);

            if (!reserva) {
                return res.status(404).send('Reserva não encontrada.');
            }

            if (status === 'Aprovada') {
                const conflito = await Reserva.findOne({
                    where: {
                        id: {
                            [Op.ne]: reserva.id
                        },
                        EspacoId: reserva.EspacoId,
                        data: reserva.data,
                        horario: reserva.horario,
                        status: 'Aprovada'
                    }
                });

                if (conflito) {
                    return res.status(400).send(
                        'Já existe uma reserva aprovada para esse horário.'
                    );
                }
            }

            await reserva.update({ status });

            res.redirect('/reservas');

        } catch (erro) {
            console.error(erro);
            res.status(500).send('Erro ao atualizar reserva.');
        }
    }
);

// Iniciar o sistema
async function iniciarServidor() {
    try {
        await sequelize.sync();

        // Criar administrador padrão, caso não exista
        const adminExiste = await Usuario.findOne({
            where: {
                email: 'admin@escola.com'
            }
        });

        if (!adminExiste) {
            const senhaProtegida = await bcrypt.hash('admin123', 10);

            await Usuario.create({
                nome: 'Administrador',
                email: 'admin@escola.com',
                senha: senhaProtegida,
                tipo: 'admin'
            });
        }

        app.listen(PORTA, () => {
            console.log(`Servidor rodando em http://localhost:${PORTA}`);
        });

    } catch (erro) {
        console.error('Erro ao iniciar o sistema:', erro);
    }
}

iniciarServidor();
