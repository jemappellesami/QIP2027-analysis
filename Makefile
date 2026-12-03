PY=.venv/bin/python
.PHONY: all site dev venv verify
venv:
	python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
all:
	$(PY) -m pipeline.run
site:
	cd site && npm install && npm run build
dev:
	cd site && npm install && npm run dev
verify:
	$(PY) -m pipeline.09_verify
