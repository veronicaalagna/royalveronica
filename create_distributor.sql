INSERT INTO "Distributor" ("id","name","email","phone","createdAt","updatedAt")
VALUES ('distr_adrian','adrian','adrian@example.com','1111111111',NOW(),NOW())
ON CONFLICT ("id") DO NOTHING;
