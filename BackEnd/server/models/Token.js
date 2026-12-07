import { DataTypes } from 'sequelize'
import sequelize from '../db.js'
import User from './User.js'

// Bejelentkezési tokenek (tokens tábla).
// Minden sikeres belépés egy új véletlen tokent hoz létre, amit a kliens
// az "Authorization: Bearer <token>" fejlécben küld vissza.
const Token = sequelize.define('Token', {
  
  token:     { type: DataTypes.STRING(64), primaryKey: true },
  userId:    { type: DataTypes.INTEGER, allowNull: false },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
}, {
  tableName: 'tokens',
  timestamps: true,     // createdAt: mikor lépett be
  updatedAt: false,
})

Token.belongsTo(User, { foreignKey: 'userId', onDelete: 'CASCADE' })
User.hasMany(Token, { foreignKey: 'userId', onDelete: 'CASCADE' })
console.log('Table "tokens" is being defined in the database')
export default Token
