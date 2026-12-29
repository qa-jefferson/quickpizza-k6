-- Deixa o banco como o de um sistema em uso, e sempre igual antes de cada teste.
-- 5000 pizzas e 10000 avaliações são os limites que o QuickPizza guarda.
BEGIN;
TRUNCATE ratings, pizza_to_ingredients, pizzas RESTART IDENTITY;

INSERT INTO pizzas (name, dough_id, tool)
SELECT 'Pizza ' || n, 1 + n % (SELECT count(*) FROM doughs), (SELECT name FROM tools LIMIT 1)
FROM generate_series(1, 5000) n;

INSERT INTO pizza_to_ingredients (pizza_id, ingredient_id)
SELECT p.id, i.id
FROM pizzas p
CROSS JOIN LATERAL (SELECT id FROM ingredients ORDER BY (id * 7 + p.id) % 13, id LIMIT 5) i;

INSERT INTO ratings (stars, user_id, pizza_id)
SELECT 1 + n % 5, 4 + n % 100, 1 + n % 5000
FROM generate_series(1, 10000) n;
COMMIT;

VACUUM ANALYZE;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
SELECT pg_stat_statements_reset();
