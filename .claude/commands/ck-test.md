Run the CK BIOMECHANICS STUDIO test suite and report honestly:
1. `.venv-ck/bin/python tests/run_tests.py $ARGUMENTS` (no arguments = all tests incl. 00 legacy regression).
2. Summarise PASS / FAIL / BLOCKED per test with the output path; for any FAIL show the error and propose a fix.
3. Never mark a test as passed that did not pass; never weaken a check to get green.
