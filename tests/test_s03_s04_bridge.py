import sqlite3, tempfile, unittest, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from s03_s04_bridge import BridgeError, initialize_database, queue_transfer

EVENT = {
 "signal_id":"S03-SIG-TEST-001","source_namespace":"S03","source_version":"3.0.0",
 "destination_namespace":"S04","destination_version":"4.0.0","kind":"HYPOTHESIS",
 "observation":"Synthetic test signal","relevance":0.91,"confidence":0.88,
 "time_horizon":"30d","provenance_refs":["source:test"],"evidence_refs":["evidence:test"],
 "limitations":["synthetic test data"]
}
class BridgeTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory()
  self.connection=sqlite3.connect(Path(self.tmp.name)/"bridge.sqlite")
  initialize_database(self.connection)
 def tearDown(self):
  self.connection.close(); self.tmp.cleanup()
 def test_eligible_transfer_is_queued_not_executed(self):
  result=queue_transfer(self.connection,EVENT)
  self.assertEqual(result["status"],"QUEUED_FOR_REVIEW")
  self.assertEqual(result["s04_state"],"WAKE_REQUEST_PENDING")
  self.assertEqual(result["production_release"],"HOLD")
 def test_low_relevance_keeps_s04_asleep(self):
  result=queue_transfer(self.connection,dict(EVENT,relevance=0.4))
  self.assertEqual(result["s04_state"],"SLEEP")
  self.assertEqual(self.connection.execute("SELECT COUNT(*) FROM bridge_transfers").fetchone()[0],0)
 def test_low_confidence_keeps_s04_asleep(self):
  self.assertEqual(queue_transfer(self.connection,dict(EVENT,confidence=0.5))["s04_state"],"SLEEP")
 def test_out_of_range_confidence_fails_closed(self):
  with self.assertRaises(BridgeError): queue_transfer(self.connection,dict(EVENT,confidence=1.2))
 def test_wrong_direction_rejected(self):
  with self.assertRaises(BridgeError): queue_transfer(self.connection,dict(EVENT,source_namespace="S04"))
 def test_identical_duplicate_is_idempotent(self):
  queue_transfer(self.connection,EVENT)
  self.assertEqual(queue_transfer(self.connection,EVENT)["status"],"ALREADY_QUEUED_IDEMPOTENT")
 def test_changed_duplicate_is_conflict(self):
  queue_transfer(self.connection,EVENT)
  with self.assertRaises(BridgeError): queue_transfer(self.connection,dict(EVENT,observation="changed"))
 def test_hypothesis_is_not_promoted_to_fact(self):
  queue_transfer(self.connection,EVENT)
  kind=self.connection.execute("SELECT evidence_kind FROM bridge_transfers").fetchone()[0]
  self.assertEqual(kind,"HYPOTHESIS")
if __name__=="__main__": unittest.main()
