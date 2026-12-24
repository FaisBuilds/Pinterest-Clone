// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase/migrations");

function readAllMigrationsSql(): string {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  return files
    .map((file) => fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8"))
    .join("\n\n");
}

describe("Supabase SQL migrations structural checks", () => {
  const sql = readAllMigrationsSql();

  const expectedTables = [
    "profiles",
    "pins",
    "tags",
    "pin_tags",
    "boards",
    "board_pins",
    "verification_requests",
  ];

  it("creates every table required in PRD Section 7.3", () => {
    for (const table of expectedTables) {
      expect(sql).toMatch(new RegExp(`create table public\\.${table}\\b`, "i"));
    }
  });

  it("enables Row Level Security on every table", () => {
    for (const table of expectedTables) {
      expect(sql).toMatch(
        new RegExp(
          `alter table public\\.${table} enable row level security;`,
          "i"
        )
      );
    }
  });

  it("defines required feed cursor and GIN search indexes", () => {
    expect(sql).toMatch(
      /create index pins_status_created_at_id_idx\s+on public\.pins \(status, created_at desc, id desc\)/i
    );
    expect(sql).toMatch(
      /create index pins_search_vector_gin_idx\s+on public\.pins using gin \(search_vector\)/i
    );
  });

  it("protects profiles.role and pins.status with both column privileges and triggers", () => {
    expect(sql).toMatch(
      /revoke all on public\.profiles from anon, authenticated;/i
    );
    expect(sql).toMatch(
      /grant insert \(id, username, display_name, avatar_url, bio, human_only\)\s+on public\.profiles to authenticated;/i
    );
    expect(sql).toMatch(
      /grant update \(username, display_name, avatar_url, bio, human_only\)\s+on public\.profiles to authenticated;/i
    );
    expect(sql).toMatch(/create trigger profiles_enforce_protected_columns/i);

    expect(sql).toMatch(
      /revoke all on public\.pins from anon, authenticated;/i
    );
    expect(sql).toMatch(
      /grant update \(title, description, source_url\)\s+on public\.pins to authenticated;/i
    );
    expect(sql).toMatch(/create trigger pins_enforce_protected_columns/i);
  });

  it("enforces private board isolation and private proof storage bucket", () => {
    expect(sql).toMatch(
      /not is_private or \(select auth\.uid\(\)\) = owner_id/i
    );
    expect(sql).toMatch(/'proofs',\s*'proofs',\s*false/i);
    expect(sql).toMatch(/'pin-uploads',\s*'pin-uploads',\s*false/i);
    expect(sql).toMatch(/create policy "proofs_select_owner_or_admin"/i);
  });
});
