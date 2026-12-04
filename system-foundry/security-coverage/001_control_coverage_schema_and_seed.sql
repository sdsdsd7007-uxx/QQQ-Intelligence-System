-- AIOS Control Coverage reference schema. Seed rows are synthetic, not assurance evidence.
BEGIN;
CREATE TABLE IF NOT EXISTS aios_threats (
 threat_id UUID PRIMARY KEY, threat_key TEXT UNIQUE NOT NULL, threat_name TEXT NOT NULL,
 category TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 severity NUMERIC(5,2) NOT NULL CHECK(severity BETWEEN 0 AND 100),
 likelihood NUMERIC(5,2) NOT NULL DEFAULT 50 CHECK(likelihood BETWEEN 0 AND 100),
 criticality TEXT NOT NULL CHECK(criticality IN ('LOW','MEDIUM','HIGH','CRITICAL')),
 owner TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','ACCEPTED','MITIGATED','RETIRED')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS aios_security_controls (
 control_id UUID PRIMARY KEY, control_key TEXT UNIQUE NOT NULL, control_name TEXT NOT NULL,
 control_domain TEXT NOT NULL, control_type TEXT NOT NULL CHECK(control_type IN ('PREVENTIVE','DETECTIVE','CORRECTIVE','GOVERNANCE')),
 owner TEXT NOT NULL, enabled BOOLEAN NOT NULL DEFAULT FALSE,
 criticality TEXT NOT NULL CHECK(criticality IN ('LOW','MEDIUM','HIGH','CRITICAL')),
 coverage_target NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK(coverage_target BETWEEN 0 AND 100),
 description TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS aios_threat_controls (
 threat_id UUID NOT NULL REFERENCES aios_threats(threat_id) ON DELETE RESTRICT,
 control_id UUID NOT NULL REFERENCES aios_security_controls(control_id) ON DELETE RESTRICT,
 required BOOLEAN NOT NULL DEFAULT TRUE, required_weight NUMERIC(6,3) NOT NULL DEFAULT 1 CHECK(required_weight>0 AND required_weight<=100),
 effectiveness NUMERIC(5,2) NOT NULL CHECK(effectiveness BETWEEN 0 AND 100), rationale TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(threat_id,control_id)
);
CREATE TABLE IF NOT EXISTS aios_control_checks (
 check_id UUID PRIMARY KEY, control_id UUID NOT NULL REFERENCES aios_security_controls(control_id) ON DELETE RESTRICT,
 check_key TEXT NOT NULL, executed_at TIMESTAMPTZ NOT NULL, valid_until TIMESTAMPTZ NOT NULL,
 result TEXT NOT NULL CHECK(result IN ('PASS','FAIL','ERROR','SKIPPED')),
 evidence_ref TEXT, evidence_sha256 TEXT, reviewer TEXT, notes TEXT NOT NULL DEFAULT '',
 CHECK(valid_until>executed_at),
 CHECK(evidence_sha256 IS NULL OR evidence_sha256 ~ '^[0-9a-f]{64}$')
);
CREATE INDEX IF NOT EXISTS ix_aios_checks_latest ON aios_control_checks(control_id,executed_at DESC);
CREATE TABLE IF NOT EXISTS aios_framework_mappings (
 control_id UUID NOT NULL REFERENCES aios_security_controls(control_id) ON DELETE RESTRICT,
 framework TEXT NOT NULL CHECK(framework IN ('SOC2','ISO27001','NIST_CSF_2','GDPR','UG_PDPA')),
 reference_code TEXT NOT NULL, mapping_type TEXT NOT NULL DEFAULT 'SUPPORTS' CHECK(mapping_type IN ('SUPPORTS','PARTIAL','NOT_APPLICABLE')),
 mapping_note TEXT NOT NULL DEFAULT '', PRIMARY KEY(control_id,framework,reference_code)
);
CREATE OR REPLACE VIEW v_aios_control_validation AS
SELECT c.control_id,c.control_key,c.control_name,c.control_domain,c.criticality,c.enabled,c.owner,c.coverage_target,
 x.check_id,x.check_key,x.executed_at,x.valid_until,x.result,x.evidence_ref,x.evidence_sha256,x.reviewer,
 COALESCE(c.enabled AND x.result='PASS' AND x.valid_until>now() AND x.evidence_ref IS NOT NULL AND x.evidence_sha256 IS NOT NULL,FALSE) AS validated
FROM aios_security_controls c
LEFT JOIN LATERAL (SELECT q.* FROM aios_control_checks q WHERE q.control_id=c.control_id ORDER BY q.executed_at DESC,q.check_id DESC LIMIT 1) x ON TRUE;
CREATE OR REPLACE VIEW v_aios_threat_coverage AS
WITH x AS (
 SELECT t.threat_id,t.threat_key,t.threat_name,t.category,t.severity,t.likelihood,t.criticality,t.owner,t.status,
 COUNT(tc.control_id) FILTER(WHERE tc.required) AS required_controls,
 COUNT(tc.control_id) FILTER(WHERE tc.required AND cv.validated) AS validated_controls,
 COALESCE(SUM(tc.required_weight) FILTER(WHERE tc.required),0) AS required_weight,
 COALESCE(SUM(tc.required_weight*tc.effectiveness/100.0) FILTER(WHERE tc.required AND cv.validated),0) AS covered_weight
 FROM aios_threats t LEFT JOIN aios_threat_controls tc ON tc.threat_id=t.threat_id
 LEFT JOIN v_aios_control_validation cv ON cv.control_id=tc.control_id
 WHERE t.status='ACTIVE' GROUP BY t.threat_id
)
SELECT *,CASE WHEN required_weight=0 THEN 0 ELSE ROUND(100*covered_weight/required_weight,2) END AS coverage_pct,
 ROUND(severity*(1-CASE WHEN required_weight=0 THEN 0 ELSE covered_weight/required_weight END),2) AS residual_risk,
 CASE WHEN required_controls=0 THEN 'UNCOVERED' WHEN covered_weight/NULLIF(required_weight,0)>=0.95 THEN 'COVERED'
 WHEN covered_weight>0 THEN 'PARTIAL' ELSE 'UNCOVERED' END AS coverage_state
FROM x;
CREATE OR REPLACE VIEW v_aios_control_coverage_summary AS
SELECT COUNT(*) AS total_controls,COUNT(*) FILTER(WHERE enabled) AS enabled_controls,
 COUNT(*) FILTER(WHERE validated) AS validated_controls,COUNT(*) FILTER(WHERE enabled AND NOT validated) AS failed_or_unverified_controls,
 COALESCE(ROUND(100.0*COUNT(*) FILTER(WHERE validated)/NULLIF(COUNT(*),0),2),0) AS validated_control_pct
FROM v_aios_control_validation;

-- Synthetic examples for wiring tests only. Replace/remove before real reporting.
INSERT INTO aios_threats(threat_id,threat_key,threat_name,category,description,severity,likelihood,criticality,owner) VALUES
('10000000-0000-4000-8000-000000000001','THR-CRED','Credential theft','IDENTITY','Unauthorized account access.',95,70,'CRITICAL','Identity Security'),
('10000000-0000-4000-8000-000000000002','THR-REPLAY','Replay attacks','API','Reuse of previously valid requests.',80,55,'HIGH','API Security'),
('10000000-0000-4000-8000-000000000003','THR-PRIV','Privilege escalation','ACCESS','Unauthorized permission elevation.',95,50,'CRITICAL','Access Governance'),
('10000000-0000-4000-8000-000000000004','THR-EXFIL','Data exfiltration','DATA','Unauthorized data disclosure.',90,45,'CRITICAL','Data Protection'),
('10000000-0000-4000-8000-000000000005','THR-TAMPER','Evidence tampering','EVENT','Unauthorized audit evidence alteration.',85,35,'HIGH','Audit Platform'),
('10000000-0000-4000-8000-000000000006','THR-RECOVERY','Recovery failure','RECOVERY','Failure to restore required services.',90,40,'CRITICAL','Resilience')
ON CONFLICT(threat_key) DO NOTHING;
INSERT INTO aios_security_controls(control_id,control_key,control_name,control_domain,control_type,owner,enabled,criticality,description) VALUES
('20000000-0000-4000-8000-000000000001','CTL-MFA','Multi-factor authentication','IDENTITY','PREVENTIVE','Identity Security',TRUE,'CRITICAL','Second-factor authentication.'),
('20000000-0000-4000-8000-000000000002','CTL-PASSKEY','Passkeys','IDENTITY','PREVENTIVE','Identity Security',TRUE,'HIGH','Phishing-resistant authentication.'),
('20000000-0000-4000-8000-000000000003','CTL-SESSION','Session monitoring','IDENTITY','DETECTIVE','Identity Security',TRUE,'HIGH','Session anomaly detection.'),
('20000000-0000-4000-8000-000000000004','CTL-CA','Conditional access','ACCESS','PREVENTIVE','Access Governance',TRUE,'HIGH','Contextual access policy.'),
('20000000-0000-4000-8000-000000000005','CTL-RBAC','Role-based access control','ACCESS','PREVENTIVE','Access Governance',TRUE,'CRITICAL','Least privilege.'),
('20000000-0000-4000-8000-000000000006','CTL-APPROVAL','Privileged approval gates','GOVERNANCE','PREVENTIVE','Governance',TRUE,'CRITICAL','Independent approval for sensitive actions.'),
('20000000-0000-4000-8000-000000000007','CTL-REPLAY','Nonce and replay protection','API','PREVENTIVE','API Security',TRUE,'HIGH','Replay-resistant request validation.'),
('20000000-0000-4000-8000-000000000008','CTL-RATE','API rate limiting','API','PREVENTIVE','API Security',TRUE,'MEDIUM','Request throttling.'),
('20000000-0000-4000-8000-000000000009','CTL-ENCRYPT','Encryption at rest and in transit','DATA','PREVENTIVE','Data Protection',TRUE,'CRITICAL','Encryption and key lifecycle.'),
('20000000-0000-4000-8000-000000000010','CTL-DLP','Data classification and egress monitoring','DATA','DETECTIVE','Data Protection',TRUE,'HIGH','Classification and egress detection.'),
('20000000-0000-4000-8000-000000000011','CTL-EVENT','Signed events and hash-chain verification','EVENT','DETECTIVE','Audit Platform',TRUE,'CRITICAL','Event integrity verification.'),
('20000000-0000-4000-8000-000000000012','CTL-BACKUP','Backup restore verification','RECOVERY','CORRECTIVE','Resilience',TRUE,'CRITICAL','Restore testing with evidence.')
ON CONFLICT(control_key) DO NOTHING;
INSERT INTO aios_threat_controls(threat_id,control_id,required,required_weight,effectiveness,rationale) VALUES
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',TRUE,1,100,'MFA reduces account takeover risk.'),
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002',TRUE,1,90,'Passkeys reduce phishing exposure.'),
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003',TRUE,1,80,'Session detection supports containment.'),
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004',TRUE,1,85,'Conditional access adds context.'),
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000007',TRUE,1,100,'Nonce and freshness checks mitigate replay.'),
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000008',TRUE,1,50,'Rate limiting reduces abuse impact.'),
('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000005',TRUE,1,95,'RBAC enforces least privilege.'),
('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000006',TRUE,1,90,'Approval gates constrain privileged actions.'),
('10000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000009',TRUE,1,80,'Encryption limits disclosure exposure.'),
('10000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000010',TRUE,1,90,'Egress monitoring improves detection.'),
('10000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000011',TRUE,1,100,'Signatures and chain verification support integrity.'),
('10000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000006',TRUE,1,70,'Privileged access controls reduce tampering opportunity.'),
('10000000-0000-4000-8000-000000000006','20000000-0000-4000-8000-000000000012',TRUE,1,100,'Restore exercises verify recoverability.')
ON CONFLICT(threat_id,control_id) DO NOTHING;
INSERT INTO aios_control_checks(check_id,control_id,check_key,executed_at,valid_until,result,evidence_ref,evidence_sha256,reviewer,notes)
SELECT ('30000000-0000-4000-8000-'||LPAD(n::text,12,'0'))::uuid,
 ('20000000-0000-4000-8000-'||LPAD(n::text,12,'0'))::uuid,'SYNTHETIC-CHECK-'||n,
 now()-interval '1 day',now()+interval '29 days',CASE WHEN n IN(3,10,12) THEN 'FAIL' ELSE 'PASS' END,
 'synthetic://evidence/'||n,MD5('synthetic-evidence-'||n)||MD5('synthetic-evidence-v2-'||n),
 'SYNTHETIC-REVIEWER','Synthetic only; replace with independently verified evidence.'
FROM generate_series(1,12) n ON CONFLICT(check_id) DO NOTHING;
INSERT INTO aios_framework_mappings(control_id,framework,reference_code,mapping_type,mapping_note)
SELECT c.control_id,f.framework,f.reference_code,'SUPPORTS','Illustrative crosswalk only; verify applicability and authoritative wording.'
FROM aios_security_controls c JOIN (VALUES
('CTL-MFA','NIST_CSF_2','PR.AA'),('CTL-MFA','ISO27001','A.5.17'),
('CTL-RBAC','NIST_CSF_2','PR.AA'),('CTL-RBAC','ISO27001','A.5.15'),
('CTL-ENCRYPT','NIST_CSF_2','PR.DS'),('CTL-ENCRYPT','ISO27001','A.8.24'),
('CTL-EVENT','NIST_CSF_2','DE.CM'),('CTL-EVENT','ISO27001','A.8.15'),
('CTL-BACKUP','NIST_CSF_2','RC.RP'),('CTL-BACKUP','ISO27001','A.8.13'),
('CTL-DLP','GDPR','Art. 5'),('CTL-DLP','UG_PDPA','Data protection principles')
) f(control_key,framework,reference_code) ON f.control_key=c.control_key
ON CONFLICT DO NOTHING;
COMMIT;
