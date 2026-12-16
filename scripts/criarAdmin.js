require('dotenv').config();
const bcrypt = require('bcryptjs');
const supabase = require('../supabaseClient');

async function main() {
  const [, , email, password] = process.argv;

  if (!email || !password) {
    console.error('Uso: node scripts/criarAdmin.js <email> <senha>');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const { error } = await supabase
    .from('users')
    .insert([{ email, password_hash: passwordHash, role: 'admin' }]);

  if (error) {
    console.error('Erro ao criar admin:', error);
    process.exit(1);
  }

  console.log('Usuário admin criado com sucesso.');
}

main();
