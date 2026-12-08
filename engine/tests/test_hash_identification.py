import pytest
from hashid import HashID
from app.hash_identification import identify_hash

@pytest.mark.parametrize('value', ['d41d8cd98f00b204e9800998ecf8427e', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', '$2y$10$' + 'a' * 53, 'not a hash'])
def test_same_candidates_as_hashid(value):
    assert [candidate['name'] for candidate in identify_hash(value)] == [candidate.name for candidate in HashID().identifyHash(value)]

def test_bounds():
    with pytest.raises(ValueError):
        identify_hash('a' * 4097)
