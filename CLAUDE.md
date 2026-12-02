# Diplomatica Factbook

- Data model follows the data scope spec Part 4 (entity, field, observation, source, license; pages read the current_value view in `src/lib/data.js`). Keep that shape.
- Field keys are `category.field_name` and never change once published. Add new keys, don't rename.
- Every fact shown or served must carry source, license and period. Don't add values without a `source.json`.
- New data goes in `datasets/<source-id>/` (see `datasets/README.md`); run `npm test` after.
- Ask the owner before anything that costs money or goes live (hosting, DNS, paid APIs).
