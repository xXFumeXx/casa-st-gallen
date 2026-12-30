"""Test dello script Flatfox, senza rete. Esegui: python -m unittest discover tests"""
import os
import sys
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

os.environ.setdefault("SUPABASE_URL", "https://esempio.test")
os.environ.setdefault("SUPABASE_SERVICE_KEY", "finta")
sys.path.insert(0, str(Path(__file__).parents[1] / "scraper"))
import common
import flatfox

ANNUNCIO = {"pk": 1, "offer_type": "RENT", "object_category": "SHARED", "status": "act", "rent_gross": 600,
            "created": "2025-01-29T10:00:00+01:00", "published": "2026-08-10T10:00:00+02:00"}


class Pagine(unittest.TestCase):
    def leggi(self, n):
        db = [{"id": i} for i in range(n)]

        def finto(path, params=None, **k):
            o = int(params["offset"])
            return db[o:o + min(int(params["limit"]), 1000)]
        with mock.patch.object(common, "sb", finto):
            return common.sb_all("annunci", {"select": "id"})

    def test_legge_tutto(self):
        for n in (0, 999, 1000, 1001, 2398):
            self.assertEqual([r["id"] for r in self.leggi(n)], list(range(n)))


class Pubblicato(unittest.TestCase):
    def test_data(self):
        self.assertEqual(flatfox.pubblicato(ANNUNCIO), "2026-08-10")
        self.assertEqual(flatfox.pubblicato({"created": "2025-01-29T10:00:00"}), "2025-01-29")
        self.assertIsNone(flatfox.pubblicato({}))

    def test_nel_documento(self):
        d = flatfox.to_doc(ANNUNCIO, date(2026, 12, 30))[1]
        self.assertEqual((d["pubblicato"], d["scoperto"]), ("2026-08-10", "2026-12-30"))

    def test_date_aggiunte_solo_dove_mancano(self):
        db = [{"id": "flatfox:1", "d": {"stato": "Contattato"}},
              {"id": "flatfox:2", "d": {"stato": "Da aprire", "pubblicato": "2026-01-01"}},
              {"id": "flatfox:3", "d": {"stato": "Non più disponibile"}}]
        scritti = []

        def finto(path, method="GET", body=None, **k):
            scritti.append((path, body))
        with mock.patch.object(flatfox, "sb_all", lambda *a: db), mock.patch.object(flatfox, "sb", finto), \
             mock.patch.object(flatfox, "pins", lambda: {1: {}, 2: {}}), mock.patch.object(flatfox, "log_check"), \
             mock.patch.object(flatfox, "details", lambda pks: [{**ANNUNCIO, "pk": p} for p in pks]), \
             mock.patch("builtins.print"):
            flatfox.main()
        self.assertEqual(scritti, [("rpc/patch_annuncio", {"p_id": "flatfox:1", "p_patch": {"pubblicato": "2026-08-10"}})])


if __name__ == "__main__":
    unittest.main()
