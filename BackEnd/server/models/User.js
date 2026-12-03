import { DataTypes } from 'sequelize'
import sequelize from '../db.js'

// FIGYELEM: a jelszó szándékosan SIMA SZÖVEGKÉNT (plain text) van tárolva.
// Nincs hash-elés – a bejelentkezés közvetlen összehasonlítással működik.
const User = sequelize.define('User', {
  
  userId:   { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  username: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false }, // plain text
  role:     { type: DataTypes.STRING, allowNull: false, defaultValue: 'guest' }, // guest | warehouse | manager | admin
}, {
  tableName: 'users',  // a meglévő "users" tábla
  timestamps: false,   // nincs createdAt / updatedAt oszlop
})
console.log('Table "users" is being defined in the database')
export default User
