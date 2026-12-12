import unittest

from motif import transform

HEADER = 'X:1\nM:4/4\nL:1/8\nQ:1/4=144\nV: Vocal clef=treble\nK:C\n'
DRAFT = HEADER + '% Verse\nV: Vocal\n"C"C2D2 E2F2|\n% Chorus\nV: Vocal\n"G"C2z2 D2E2|\nV: Ins\nC,8|'


def remix(**kwargs):
    args = dict(draft=DRAFT, a=HEADER+'C2E2G4|', b=HEADER+'C2B,2A,4|',
                scope='hook', start=1, length=4, seed=10, role='hook', strength=100,
                blend=0, shuffle=0, lyrics='[Verse]\nText\n[Chorus]\nHook')
    return transform({**args, **kwargs})


class TestRemix(unittest.TestCase):
    def test_rewrites_chorus_only(self):
        result = remix()
        self.assertEqual(result['abc'], DRAFT.replace('z2 D2E2', 'z2 E2G2'))
        self.assertEqual(result['changed'], [1, 0])
        self.assertFalse(result['estimated'])

    def test_b(self):
        self.assertIn('C2z2 B,2A,2', remix(blend=100)['abc'])

    def test_estimate(self):
        draft = HEADER+'C2D2E4|C2D2E4|'
        result = remix(draft=draft)
        self.assertTrue(result['estimated'])
        self.assertTrue(result['abc'].endswith('C2D2E4|C2E2G4|'))

    def test_repeat_and_donor_offset(self):
        draft = HEADER + ("% Chorus\nC2D2E4|\n% Verse\nC2D2E4|\n" * 3)
        result = remix(draft=draft, blend=100, bStart=2, b=HEADER+"CDE|CAF|")
        self.assertEqual(result["abc"].count("C2A2F4|"), 3)
        result = remix(draft=draft, blend=50, shuffle=100, lockHook=True)
        self.assertIn(result["changed"], ([3,0],[0,3]))

    def test_zero(self):
        self.assertEqual(remix(strength=0)['abc'], DRAFT)

    def test_pre_chorus(self):
        draft = DRAFT.replace('% Verse', '% Pre-Chorus')
        self.assertIn('"C"C2D2 E2F2', remix(draft=draft)['abc'])

    def test_section_repeat(self):
        result = remix(draft=HEADER+('% Chorus\nC2D2E4|\n% Verse\nC2D2E4|\n'*2),
                       a=HEADER+'C2E2G4|C2E2B4|')
        self.assertEqual(result['abc'].count('C2E2G4|'), 2)

    def test_invalid_source(self):
        with self.assertRaises(ValueError):
            remix(a=HEADER+'Z|')

    def test_seeded(self):
        self.assertEqual(remix(blend=50,shuffle=40), remix(blend=50,shuffle=40))


if __name__ == '__main__':
    unittest.main()
