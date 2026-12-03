-- ==============================================================================
-- Rollback for 20261203_taxonomy_expansion.sql
--
-- 1. Deletes ONLY tags created by this migration that have NO dependent
--    references (paper_tag_assignments, paper_tags, paper_tag_suggestions, or children).
-- 2. Restores "Deep Learning" -> "Deep Learing" (slug: deeplearing, parent: AI).
-- 3. Restores legacy root "AI" status = 'APPROVED' and removes 'ai' alias.
-- 4. Removes migration record from schema_migrations.
-- ==============================================================================

DO $$
DECLARE
  v_legacy_ai_id UUID := '589a50ce-0992-4d58-a5e4-6e5c590fc83d';
  v_dl_id        UUID := 'f6c2edc2-841d-44f3-b718-798bec353438';
  v_ai_id        UUID := 'ef5f39e2-176d-4bc2-941b-2e1ac19ce4ca';
  v_slug         TEXT;
  v_deleted      INT := 1;
  v_target_slugs TEXT[] := ARRAY[
    -- Leaf & mid-level tags first, roots last (loop handles leaf-to-root safely)
    'reinforcement_learning', 'representation_learning', 'machine_learning',
    'large_language_models', 'convolutional_neural_networks', 'recurrent_neural_networks',
    'object_detection', 'image_recognition', 'software_engineering',
    'distributed_systems', 'data_mining_and_information_retrieval',
    'bacteriology', 'antimicrobial_activity_and_resistance', 'microbiology',
    'genomics', 'bioinformatics', 'molecular_biology_and_genetics',
    'natural_products_and_essential_oils', 'drug_discovery', 'pharmacology_and_medicinal_chemistry',
    'biological_and_life_sciences',
    'aging_and_longevity', 'preventive_medicine', 'public_health_and_epidemiology',
    'oncology', 'neurology', 'clinical_medicine', 'medicine_and_health_sciences',
    'social_support_and_prosocial_behavior', 'interpersonal_relationships', 'social_psychology',
    'decision_making', 'behavioral_research', 'cognitive_and_behavioral_science',
    'psychology_and_social_sciences',
    'quantum_physics', 'quantum_optics_and_interference', 'condensed_matter_physics',
    'physics', 'physical_sciences',
    'numerical_analysis', 'partial_differential_equations', 'optimization',
    'applied_mathematics', 'statistics_and_probability', 'mathematics',
    'organic_chemistry', 'analytical_chemistry', 'biochemistry', 'chemistry',
    'wind_energy', 'energy_storage_and_batteries',
    'climate_science', 'sustainability', 'environmental_sciences'
  ];
BEGIN
  -- Iteratively delete unreferenced migration-created tags from leaves up to roots
  WHILE v_deleted > 0 LOOP
    WITH deletable AS (
      SELECT t.id
      FROM topic_tags t
      WHERE t.slug = ANY(v_target_slugs)
        AND t.is_private = FALSE
        AND NOT EXISTS (SELECT 1 FROM topic_tags c WHERE c.parent_id = t.id)
        AND NOT EXISTS (SELECT 1 FROM paper_tag_assignments pta WHERE pta.tag_id = t.id)
        AND NOT EXISTS (SELECT 1 FROM paper_tags pt WHERE pt.tag_id = t.id)
        AND NOT EXISTS (SELECT 1 FROM paper_tag_suggestions pts WHERE pts.matched_tag_id = t.id OR pts.suggested_parent_id = t.id)
    )
    DELETE FROM topic_tags t
    USING deletable d
    WHERE t.id = d.id;

    GET DIAGNOSTICS v_deleted = ROW_COUNT;
  END LOOP;

  -- Restore Deep Learing original name, slug, description, and parent
  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_dl_id)
     AND EXISTS (SELECT 1 FROM topic_tags WHERE id = v_legacy_ai_id) THEN
    UPDATE topic_tags
    SET name = 'Deep Learing',
        slug = 'deeplearing',
        parent_id = v_legacy_ai_id,
        description = NULL
    WHERE id = v_dl_id;
  END IF;

  -- Restore legacy root AI tag and remove alias mapping
  IF EXISTS (SELECT 1 FROM topic_tags WHERE id = v_legacy_ai_id) THEN
    UPDATE topic_tags
    SET status = 'APPROVED',
        rejection_reason = NULL
    WHERE id = v_legacy_ai_id;
  END IF;

  DELETE FROM tag_aliases
  WHERE alias_slug = 'ai' AND canonical_tag_id = v_ai_id;

  DELETE FROM schema_migrations
  WHERE name = '20261203_taxonomy_expansion.sql';
END $$;
