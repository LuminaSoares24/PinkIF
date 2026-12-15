const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Espaco = sequelize.define('Espaco', {
    nome: {
        type: DataTypes.STRING,
        allowNull: false
    },
    tipo: {
        type: DataTypes.STRING,
        allowNull: false
    },
    capacidade: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    descricao: {
        type: DataTypes.STRING
    }
});

module.exports = Espaco;
