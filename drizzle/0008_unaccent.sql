-- Custom SQL migration file, put your code below! --
-- Quitar tildes al buscar: unaccent('José') → 'Jose' (usado en los buscadores del panel)
CREATE EXTENSION IF NOT EXISTS unaccent;