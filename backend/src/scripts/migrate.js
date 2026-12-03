import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from '../config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrations() {
  const migrationsDir = path.resolve(__dirname, '../../migrations');
  const migrationFiles = [
    'schema.sql',
    '20261017_email_verification.sql',
    '20261017_sso_identities.sql',
    '20261018_sessions.sql',
    '20261018_roles_and_permissions.sql',
    '20261018_rbac.sql',
    '20261019_annotations.sql',
    '20261024_topic_tags.sql',
    '20261024_paper_metadata.sql',
    '20261025_discussions_and_collaborators.sql',
    '20261025_fr08_ai_summaries.sql',
    '20261026_genai_usage_tracking.sql',
    '20261026_paper_tag_assignments.sql',
    '20261026_paper_tags_and_search.sql',
    '20261027_notifications_and_stars.sql',
    '20261027_citations.sql',
    '20261027_paper_sections_and_recommendations.sql',
    '20261106_paper_assets_and_extraction_jobs.sql',
    '20261108_direct_messaging.sql',
    '20261113_external_publications.sql',
    '20261114_group_membership.sql',
    '20261114_messaging_groups.sql',
    '20261114_tag_suggestions_and_private_tags.sql',
    '20261116_unify_group_participant_roles.sql',
    '20261116_structured_summaries.sql',
    '20261117_legacy_annotation_and_tag_audit.sql',
    '20261118_paper_ownership_visibility_access.sql',
    '20261118_account_type_and_posts.sql',
    '20261123_post_sharing.sql',
    '20261123_fr41_publication_verification.sql',
    '20261130_google_avatar.sql',
    '20261202_post_likes.sql',
    '20261202_post_comments.sql',
    '20261203_taxonomy_expansion.sql',
    '20261203_imagekit_pdf_storage.sql',
    '20261204_chat_requests.sql',
  ];
  // Optionally run only one explicitly selected migration.
  const onlyIndex = process.argv.indexOf('--only');
  let filesToRun = migrationFiles;

  if (onlyIndex !== -1) {
    const selectedFile = process.argv[onlyIndex + 1];

    if (!selectedFile || !migrationFiles.includes(selectedFile)) {
      throw new Error(
        `Invalid migration selection: ${selectedFile || 'missing filename'}`
      );
    }

    filesToRun = [selectedFile];
  }

  console.log('--- Starting Database Migrations ---');
  const client = await pool.connect();

  try {
    // Ensure migration tracking table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Fetch already applied migrations
    const appliedResult = await client.query('SELECT name FROM schema_migrations');
    const appliedSet = new Set(appliedResult.rows.map(r => r.name));

    for (const fileName of filesToRun) {
      if (appliedSet.has(fileName)) {
        console.log(`[SKIPPED] ${fileName} already applied.`);
        continue;
      }

      const filePath = path.join(migrationsDir, fileName);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Required migration file not found: ${filePath}`);
      }

      console.log(`[APPLYING] ${fileName}...`);
      const sql = fs.readFileSync(filePath, 'utf8');

      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING',
        [fileName]
      );
      await client.query('COMMIT');
      console.log(`[SUCCESS] ${fileName} applied successfully.`);
    }

    console.log('--- All migrations executed successfully ---');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[ERROR] Migration failed:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  runMigrations();
}
