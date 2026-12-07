import { DataTypes } from 'sequelize'
import { sequelize } from '../db.js'

const { INTEGER, STRING } = DataTypes

// A táblanevek az adatbázisterv szerintiek (Megyek, Varosok, ugyfelek).
// MySQL/Linux alatt a kis- és nagybetű számít, ott igazítsd a tényleges nevekhez.

export const Megye = sequelize.define(
  'Megye',
  {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    megye: { type: STRING(30), allowNull: false },
  },
  { tableName: 'Megyek', timestamps: false },
)

export const Varos = sequelize.define(
  'Varos',
  {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    irszam: { type: STRING(4), allowNull: false },
    varos: { type: STRING(30), allowNull: false },
    // az adatbázisban az idegen kulcs oszlopa is "megye" nevű, a modellben megyeid
    megyeid: { type: INTEGER, allowNull: false, field: 'megye' },
  },
  { tableName: 'Varosok', timestamps: false },
)

export const Ugyfel = sequelize.define(
  'Ugyfel',
  {
    id: { type: INTEGER, primaryKey: true, autoIncrement: true },
    cegnev: { type: STRING(40), validate: { len: [0, 40] } },
    nev: { type: STRING(40), allowNull: false, validate: { notEmpty: true, len: [1, 40] } },
    varosid: { type: INTEGER, allowNull: false },
    cim: { type: STRING(50), validate: { len: [0, 50] } },
    adoszam: { type: STRING(13), validate: { len: [0, 13] } },
    email: { type: STRING(50), allowNull: false, validate: { isEmail: true, len: [3, 50] } },
    telefonszam: { type: STRING(11), allowNull: false, validate: { notEmpty: true, len: [1, 11] } },
  },
  { tableName: 'ugyfelek', timestamps: false },
)

Megye.hasMany(Varos, { foreignKey: 'megyeid', as: 'varosok' })
Varos.belongsTo(Megye, { foreignKey: 'megyeid', as: 'megye' })
Varos.hasMany(Ugyfel, { foreignKey: 'varosid', as: 'ugyfelek' })
Ugyfel.belongsTo(Varos, { foreignKey: 'varosid', as: 'varos' })

export { sequelize }
