begin;
select plan(1);
select fail('Fallo deliberado para validar la regla de fusión de main');
select * from finish();
rollback;
