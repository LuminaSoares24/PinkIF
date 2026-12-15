const Usuario = require('./usuario.model');
const Espaco = require('./espaco.model');
const Reserva = require('./reserva.model');

Usuario.hasMany(Reserva, {
    foreignKey: 'UsuarioId'
});

Reserva.belongsTo(Usuario, {
    foreignKey: 'UsuarioId'
});

Espaco.hasMany(Reserva, {
    foreignKey: 'EspacoId'
});

Reserva.belongsTo(Espaco, {
    foreignKey: 'EspacoId'
});

module.exports = {
    Usuario,
    Espaco,
    Reserva
};
