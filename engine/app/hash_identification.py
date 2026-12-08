"""Local format identification using the same signatures as hashID."""
from hashid import HashID


def identify_hash(value: str) -> list[dict]:
    if len(value) > 4096:
        raise ValueError('Hash input must not exceed 4096 characters')
    return [dict(name=mode.name, hashcat=mode.hashcat, john=mode.john,
                 extended=mode.extended) for mode in HashID().identifyHash(value)]
