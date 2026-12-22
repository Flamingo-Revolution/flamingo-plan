"""A reusable standard for local-election campaigns: data structure, analysis and recommendations, per country.

    from local_elections import spec, dataset, report
    s = spec.load("albania")
    ds = dataset.load("data/albania")
    result = report.analyze(s, ds)
"""
__version__ = "0.1.0"
