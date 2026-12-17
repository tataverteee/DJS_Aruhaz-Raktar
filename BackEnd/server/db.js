import { Sequelize } from 'sequelize'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const sequelize = new Sequelize({
  dialect: 'sqlite',
  // Alapból a BackEnd/database/database.sqlite; a DB_FILE környezeti változóval másik
  // fájl is megadható (pl. teszteléshez egy másolat), így az igazi adatbázis érintetlen marad.
  storage: process.env.DB_FILE || path.join(__dirname, '..', 'database', 'database.sqlite'),
  logging: false, // set to console.log to see the generated SQL
})

export default sequelize
export { sequelize } // a models/index.js nevesített importtal kéri
