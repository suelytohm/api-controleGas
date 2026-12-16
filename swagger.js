const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API Controle Gás',
      version: '1.0.0',
      description: 'API para consulta e cadastro de distribuidoras de gás.',
    },
    servers: [{ url: 'http://localhost:3000' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        Distribuidora: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            nome: { type: 'string', example: 'Gás Rápido' },
            cnpj: { type: 'string', example: '12345678000199' },
            cidade: { type: 'string', example: 'São Paulo' },
            estado: { type: 'string', example: 'SP' },
            whatsapp: { type: 'string', example: '5511999999999' },
            whatsappLink: { type: 'string', example: 'https://wa.me/5511999999999' },
          },
        },
        Revendedor: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            cnpj: { type: 'string', example: '12345678000199' },
            nome: { type: 'string', example: 'PARAIBA GAS' },
            razaoSocial: { type: 'string', example: 'RITA SAMPAIO LEITE' },
            nomeFantasia: { type: 'string', nullable: true, example: 'PARAIBA GAS' },
            cidade: { type: 'string', example: 'ARCOVERDE' },
            estado: { type: 'string', example: 'PE' },
            endereco: { type: 'string', example: 'RUA JOAQUIM TENORIO CAVALCANTE DE MELO' },
            bairro: { type: 'string', example: 'BOA VISTA' },
            cep: { type: 'string', example: '56519100' },
            distribuidora: { type: 'string', example: 'LIQUIGAS' },
            whatsapp: { type: 'string', nullable: true, example: '5587991946300' },
            whatsappLink: { type: 'string', nullable: true, example: 'https://wa.me/5587991946300' },
            telefone: { type: 'string', nullable: true, example: '(87) 91946300' },
            email: { type: 'string', nullable: true, example: 'contato@exemplo.com' },
          },
        },
        Erro: {
          type: 'object',
          properties: {
            erro: { type: 'string', example: 'Mensagem de erro.' },
          },
        },
      },
    },
  },
  apis: ['./server.js'],
};

module.exports = swaggerJsdoc(options);
