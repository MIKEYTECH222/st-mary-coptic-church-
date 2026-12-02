-- Adds structured answer payloads for custom quiz question types.
-- Existing essay question storage and review flow are preserved.
ALTER TABLE public.quiz_questions
  DROP CONSTRAINT IF EXISTS quiz_questions_options_check;

ALTER TABLE public.quiz_questions
  ADD CONSTRAINT quiz_questions_options_check
  CHECK (
    CASE
      WHEN jsonb_typeof(options) = 'array'
        THEN jsonb_array_length(options) >= 2
      WHEN jsonb_typeof(options) = 'object' AND options->>'subtype' = 'fill'
        THEN jsonb_typeof(options->'answers') = 'array'
          AND jsonb_array_length(options->'answers') >= 1
      WHEN jsonb_typeof(options) = 'object' AND options->>'subtype' = 'multi_fill'
        THEN jsonb_typeof(options->'answers') = 'array'
          AND jsonb_array_length(options->'answers') >= 1
      WHEN jsonb_typeof(options) = 'object' AND options->>'subtype' = 'matching'
        THEN jsonb_typeof(options->'pairs') = 'array'
          AND jsonb_array_length(options->'pairs') >= 2
      WHEN jsonb_typeof(options) = 'object' AND options->>'subtype' = 'grid_word'
        THEN jsonb_typeof(options->'grid') = 'array'
          AND jsonb_array_length(options->'grid') >= 2
          AND jsonb_typeof(options->'words') = 'array'
          AND jsonb_array_length(options->'words') >= 1
      WHEN jsonb_typeof(options) = 'object' AND options->>'subtype' = 'ordering'
        THEN jsonb_typeof(options->'items') = 'array'
          AND jsonb_array_length(options->'items') >= 2
      WHEN jsonb_typeof(options) = 'object' AND options->>'subtype' = 'long_text'
        THEN true
      ELSE false
    END
  );
