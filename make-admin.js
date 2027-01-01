require("./config/databse_config")()
.then(db => db.collection("users").updateOne(
  { phone: "09056267410" },
  { $set: { role: "admin" } }
))
.then(r => {
  console.log(r);
  process.exit(0);
})
.catch(e => {
  console.error(e);
  process.exit(1);
});
