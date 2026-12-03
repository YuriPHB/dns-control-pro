"""Politicas de horario do bloqueio de dominios."""
import unittest
from datetime import datetime
from policy import schedule_active, validate_schedule, domain_is_blocked


class PolicyTest(unittest.TestCase):
    def test_regular_window(self):
        days, start, end = validate_schedule([0, 2, 4], "09:00", "17:00")
        self.assertTrue(schedule_active(days,start,end,datetime(2026,12,7,12,0)))  # segunda
        self.assertFalse(schedule_active(days,start,end,datetime(2026,12,8,12,0))) # terca
        self.assertFalse(schedule_active(days,start,end,datetime(2026,12,7,17,0)))

    def test_overnight(self):
        days,start,end=validate_schedule([0],"22:00","06:00")
        self.assertTrue(schedule_active(days,start,end,datetime(2026,12,7,23,30)))
        self.assertTrue(schedule_active(days,start,end,datetime(2026,12,8,5,30)))
        self.assertFalse(schedule_active(days,start,end,datetime(2026,12,8,7,0)))
        self.assertFalse(schedule_active(days,start,end,datetime(2026,12,9,5,0)))

    def test_invalid(self):
        for args in [([], "08:00","09:00"), ([7],"08:00","09:00"),
                     ([0,0],"08:00","09:00"), ([0],"8:00","09:00"),
                     ([0],"08:00","08:00")]:
            with self.assertRaises(ValueError):
                validate_schedule(*args)

    def test_optional(self):
        now=datetime(2026,12,7,12,0)
        self.assertTrue(domain_is_blocked("example.org",True,{},now))
        self.assertFalse(domain_is_blocked("example.org",False,{},now))
        self.assertTrue(domain_is_blocked("example.org",True,
            {"example.org":([0],"09:00","17:00")},now))
        self.assertFalse(domain_is_blocked("example.org",True,
            {"example.org":([0],"17:00","19:00")},now))


if __name__=="__main__":
    unittest.main()
