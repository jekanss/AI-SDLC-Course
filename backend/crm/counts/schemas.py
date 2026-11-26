from backend.core.schemas import Model


class Counts(Model):
    organizations: int
    contacts: int
    deals: int
    open_deals: int
