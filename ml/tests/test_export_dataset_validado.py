import io
import json
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from ml.src.export_dataset_validado import fetch_rows


class ExportDatasetTest(unittest.TestCase):
    @patch("ml.src.export_dataset_validado.urllib.request.urlopen")
    def test_continues_until_empty_even_when_server_caps_pages(self, urlopen):
        first = {"ticket_id": "00000000-0000-0000-0000-000000000001", "estado": "confirmada"}
        second = {"ticket_id": "00000000-0000-0000-0000-000000000002", "estado": "corregida"}
        urlopen.side_effect = [
            io.BytesIO(json.dumps(page).encode()) for page in [[first], [second], []]
        ]

        self.assertEqual(fetch_rows("http://127.0.0.1", "local-test"), [first, second])
        queries = [
            parse_qs(urlsplit(call.args[0].full_url).query) for call in urlopen.call_args_list
        ]
        self.assertNotIn("ticket_id", queries[0])
        self.assertEqual(queries[1]["ticket_id"], [f"gt.{first['ticket_id']}"])
        self.assertEqual(queries[2]["ticket_id"], [f"gt.{second['ticket_id']}"])
        for query in queries:
            self.assertEqual(query["order"], ["ticket_id.asc"])
            self.assertEqual(query["estado"], ["in.(confirmada,corregida)"])

    @patch("ml.src.export_dataset_validado.urllib.request.urlopen")
    def test_rejects_repeated_ticket_or_unvalidated_feedback(self, urlopen):
        confirmed = {"ticket_id": "00000000-0000-0000-0000-000000000001", "estado": "confirmada"}
        pending = {"ticket_id": "00000000-0000-0000-0000-000000000002", "estado": "pendiente"}

        for unexpected in [confirmed, pending]:
            with self.subTest(row=unexpected):
                urlopen.side_effect = [
                    io.BytesIO(json.dumps([row]).encode()) for row in [confirmed, unexpected]
                ]
                with self.assertRaises(ValueError):
                    fetch_rows("http://127.0.0.1", "local-test")
