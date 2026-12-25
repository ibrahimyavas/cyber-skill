import { buildSchema, graphql } from 'graphql';
import { passwordLogin } from './auth.js';
import { db, isMember } from './db.js';

const schema = buildSchema(`
  type Card { id: Int!, title: String!, color: String! }
  type Board { id: Int!, name: String!, cards: [Card!]! }
  type Session { token: String, ticket: String }
  type Query { boards: [Board!]!, board(id: Int!): Board, card(id: Int!): Card }
  type Mutation { login(username: String!, password: String!): Session }
`);

const withCards = (board) => ({
  ...board,
  cards: () => db.prepare('SELECT * FROM cards WHERE board_id = ?').all(board.id),
});

const root = {
  boards: (_, { user }) =>
    user
      ? db.prepare('SELECT b.* FROM boards b JOIN members m ON m.board_id = b.id WHERE m.user_id = ?').all(user.id).map(withCards)
      : [],
  board: ({ id }, { user }) => {
    if (!user || !isMember(id, user.id)) return null;
    return withCards(db.prepare('SELECT * FROM boards WHERE id = ?').get(id));
  },
  card: ({ id }) => db.prepare('SELECT * FROM cards WHERE id = ?').get(id),
  login: ({ username, password }) => passwordLogin(username, password),
};

export const runQuery = (source, variableValues, user) =>
  graphql({ schema, source: String(source), rootValue: root, contextValue: { user }, variableValues });
